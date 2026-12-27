import cron from 'node-cron';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';
import { sendReminderEmail } from '../services/emailService.js';

function getTodayDateUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function parseDateUtcMidnight(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

function getRelevantDate(item) {
  if (item.category === 'electronics') {
    return item.warranty_end_date || item.expiry_date || null;
  }
  return item.expiry_date || item.warranty_end_date || null;
}

function classifyMilestone(daysLeft) {
  if (daysLeft <= 0) return 'expired';
  if (daysLeft <= 7) return '7_day_warning';
  if (daysLeft <= 14) return '14_day_warning';
  return null;
}

function buildNotificationCopy(item, milestoneType, daysLeft, targetDate) {
  const isWarranty = item.category === 'electronics' && item.warranty_end_date;
  const noun = isWarranty ? 'warranty' : 'expiry';

  if (milestoneType === 'expired') {
    const timing =
      daysLeft === 0
        ? 'today'
        : `${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`;
    return {
      title: isWarranty ? `Warranty Ended: ${item.name}` : `Expired: ${item.name}`,
      message: `${item.name} (${item.category}) reached its ${noun} date on ${targetDate} (${timing}).`,
    };
  }

  if (milestoneType === '7_day_warning') {
    return {
      title: isWarranty
        ? `7-Day Warranty Alert: ${item.name}`
        : `7-Day Expiry Alert: ${item.name}`,
      message: `${item.name} (${item.category}) ${noun} is in ${daysLeft} day${daysLeft === 1 ? '' : 's'} (${targetDate}).`,
    };
  }

  return {
    title: isWarranty
      ? `14-Day Warranty Reminder: ${item.name}`
      : `14-Day Expiry Reminder: ${item.name}`,
    message: `${item.name} (${item.category}) ${noun} is coming up in ${daysLeft} days (${targetDate}).`,
  };
}

export async function runReminderCheck({ userId = null } = {}) {
  if (!isSupabaseConfigured || !supabaseAdmin) {
    throw new Error('Supabase is not configured on the server.');
  }

  let itemsQuery = supabaseAdmin.from('items').select('*');
  if (userId) {
    itemsQuery = itemsQuery.eq('user_id', userId);
  }

  const { data: items, error: itemsError } = await itemsQuery;
  if (itemsError) {
    throw new Error(`Failed to fetch items for reminder check: ${itemsError.message}`);
  }

  const today = getTodayDateUtcMidnight();
  const profileCache = new Map();

  let alertsCreated = 0;
  let emailsSent = 0;
  let emailsSkipped = 0;
  let skippedDuplicates = 0;
  let expiringItemsCount = 0;
  let sampleExpiringItem = null;
  const createdAlerts = [];

  for (const item of items || []) {
    const targetDate = getRelevantDate(item);
    if (!targetDate) continue;

    const targetMidnight = parseDateUtcMidnight(targetDate);
    if (!targetMidnight) continue;

    const daysLeft = Math.round((targetMidnight.getTime() - today.getTime()) / 86400000);
    const milestoneType = classifyMilestone(daysLeft);
    if (!milestoneType) continue;

    expiringItemsCount += 1;
    if (!sampleExpiringItem) {
      sampleExpiringItem = buildNotificationCopy(item, milestoneType, daysLeft, targetDate);
    }

    // Check if alert already exists for this item & milestone
    const { data: existingNotif, error: checkError } = await supabaseAdmin
      .from('notifications')
      .select('id')
      .eq('item_id', item.id)
      .eq('type', milestoneType)
      .maybeSingle();

    if (checkError) {
      console.error('[ReminderCron] Error checking existing notification:', checkError.message);
      continue;
    }

    if (existingNotif) {
      skippedDuplicates += 1;
      continue;
    }

    // Load user profile (cached per run)
    let profile = profileCache.get(item.user_id);
    if (profile === undefined) {
      const { data: profData } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', item.user_id)
        .maybeSingle();

      let resolvedProfile = profData;
      if (!resolvedProfile || !resolvedProfile.email) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(item.user_id);
        if (userData?.user) {
          resolvedProfile = {
            id: item.user_id,
            full_name:
              resolvedProfile?.full_name || userData.user.user_metadata?.full_name || '',
            email: resolvedProfile?.email || userData.user.email || '',
            email_notifications: resolvedProfile?.email_notifications ?? true,
            in_app_notifications: resolvedProfile?.in_app_notifications ?? true,
            push_notifications: resolvedProfile?.push_notifications ?? false,
          };
        }
      }

      profile = resolvedProfile || null;
      profileCache.set(item.user_id, profile);
    }

    const { title, message } = buildNotificationCopy(item, milestoneType, daysLeft, targetDate);

    // Insert in-app notification if enabled (default true)
    if (profile?.in_app_notifications !== false) {
      const { data: inserted, error: insertError } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: item.user_id,
          item_id: item.id,
          title,
          message,
          type: milestoneType,
          is_read: false,
        })
        .select()
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          skippedDuplicates += 1;
          continue;
        }
        console.error('[ReminderCron] Failed inserting notification:', insertError.message);
      } else {
        alertsCreated += 1;
        createdAlerts.push(inserted);
      }
    }

    // Send email if user enabled email notifications
    if (profile?.email_notifications !== false && profile?.email) {
      const emailResult = await sendReminderEmail({
        to: profile.email,
        userName: profile.full_name,
        item,
        milestoneType,
        daysLeft,
        targetDate,
      });
      if (emailResult.sent) {
        emailsSent += 1;
      } else if (emailResult.skipped) {
        emailsSkipped += 1;
      }
    }
  }

  return {
    scannedItems: (items || []).length,
    expiringItemsCount,
    sampleExpiringItem,
    alertsCreated,
    emailsSent,
    emailsSkipped,
    skippedDuplicates,
    createdAlerts,
  };
}

let cronTask = null;

export function startReminderCron() {
  if (cronTask) return cronTask;

  // Run daily at 8:00 AM server time
  cronTask = cron.schedule('0 8 * * *', async () => {
    console.log('[ReminderCron] Running daily expiry & warranty reminder check...');
    try {
      const summary = await runReminderCheck();
      console.log('[ReminderCron] Completed:', {
        scannedItems: summary.scannedItems,
        alertsCreated: summary.alertsCreated,
        emailsSent: summary.emailsSent,
        skippedDuplicates: summary.skippedDuplicates,
      });
    } catch (err) {
      console.error('[ReminderCron] Daily check failed:', err.message);
    }
  });

  console.log('[ReminderCron] Scheduled daily reminder check at 08:00 (0 8 * * *).');
  return cronTask;
}

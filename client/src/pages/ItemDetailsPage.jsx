import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Download,
  UploadCloud,
  Save,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { downloadStorageFile, uploadFileToStorage } from '../lib/supabase';
import { CategoryIcon } from '../components/CategoryIcon';
import StoragePreview from '../components/StoragePreview';
import { CATEGORY_META, formatDate, getItemStatus } from '../utils/dateStatus';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get(`/api/items/${id}`);
        if (active) {
          setItem(res.data);
          setForm(res.data);
        }
      } catch (err) {
        if (active) setError(err.message || 'Item not found.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.put(`/api/items/${id}`, form);
      setItem(res.data);
      setForm(res.data);
      setEditing(false);
    } catch (err) {
      setError(err.message || 'Failed to update item.');
    } finally {
      setSaving(false);
    }
  };

  const handleReplaceDocument = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingDoc(true);
    setError('');
    try {
      const uploaded = await uploadFileToStorage(file, user.id);
      const isImage = file.type.startsWith('image/');
      const res = await api.put(`/api/items/${id}`, {
        ...item,
        image_url: isImage ? uploaded.path : item.image_url,
        document_url: uploaded.path,
        document_name: uploaded.fileName,
      });
      setItem(res.data);
      setForm(res.data);
    } catch (err) {
      setError(err.message || 'Failed to upload replacement document.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/api/items/${id}`);
      navigate('/items', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to delete item.');
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded-xl bg-slate-200" />
        <div className="h-80 animate-pulse rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-900">{error || 'Item not found.'}</p>
        <Link
          to="/items"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Items
        </Link>
      </div>
    );
  }

  const status = getItemStatus(item);
  const catMeta = CATEGORY_META[item.category] || CATEGORY_META.grocery;
  const docSource = item.document_url || item.image_url;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Items
        </Link>

        <div className="flex items-center gap-2.5">
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Item
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Metadata / Edit Form */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
          {!editing ? (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <CategoryIcon category={item.category} size="lg" />
                  <div>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${catMeta.pillClass}`}
                    >
                      {catMeta.label}
                    </span>
                    <h1 className="mt-1.5 text-2xl font-bold text-slate-900">{item.name}</h1>
                    {item.brand_or_manufacturer && (
                      <p className="text-sm text-slate-500">{item.brand_or_manufacturer}</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${status.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                    {status.label}
                  </span>
                  <p className="mt-1.5 text-xs font-semibold text-slate-600">
                    {status.countdownText}
                  </p>
                </div>
              </div>

              <dl className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50 p-4 border border-slate-100">
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    {item.category === 'electronics' ? 'Model Number' : 'Batch / Lot Number'}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {item.batch_or_model_number || '—'}
                  </dd>
                </div>

                {item.category === 'electronics' && (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Serial Number</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {item.serial_number || '—'}
                    </dd>
                  </div>
                )}

                {item.category !== 'electronics' && (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Manufacturing Date</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatDate(item.manufacturing_date)}
                    </dd>
                  </div>
                )}

                <div>
                  <dt className="text-xs font-medium text-slate-500">Purchase Date</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatDate(item.purchase_date)}
                  </dd>
                </div>

                {item.category !== 'electronics' ? (
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Expiry Date</dt>
                    <dd className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatDate(item.expiry_date)}
                    </dd>
                  </div>
                ) : (
                  <>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Warranty Start Date</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                        {formatDate(item.warranty_start_date)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Warranty End Date</dt>
                      <dd className="mt-0.5 text-sm font-bold text-slate-900">
                        {formatDate(item.warranty_end_date)}
                      </dd>
                    </div>
                  </>
                )}

                <div>
                  <dt className="text-xs font-medium text-slate-500">Added On</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {new Date(item.created_at).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Notes
                </h2>
                <p className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm text-slate-700 whitespace-pre-wrap">
                  {item.notes || 'No notes recorded.'}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">Edit Item Details</h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setForm(item);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name || ''}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category || 'grocery'}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="grocery">Grocery</option>
                    <option value="medicine">Medicine</option>
                    <option value="electronics">Electronics</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand / Manufacturer
                  </label>
                  <input
                    type="text"
                    value={form.brand_or_manufacturer || ''}
                    onChange={(e) => setForm({ ...form, brand_or_manufacturer: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Batch / Model Number
                  </label>
                  <input
                    type="text"
                    value={form.batch_or_model_number || ''}
                    onChange={(e) => setForm({ ...form, batch_or_model_number: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                {form.category === 'electronics' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Serial Number
                    </label>
                    <input
                      type="text"
                      value={form.serial_number || ''}
                      onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={form.purchase_date || ''}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>

                {form.category !== 'electronics' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Manufacturing Date
                      </label>
                      <input
                        type="date"
                        value={form.manufacturing_date || ''}
                        onChange={(e) => setForm({ ...form, manufacturing_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={form.expiry_date || ''}
                        onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Warranty Start Date
                      </label>
                      <input
                        type="date"
                        value={form.warranty_start_date || ''}
                        onChange={(e) => setForm({ ...form, warranty_start_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Warranty End Date
                      </label>
                      <input
                        type="date"
                        value={form.warranty_end_date || ''}
                        onChange={(e) => setForm({ ...form, warranty_end_date: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={form.notes || ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setForm(item);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right: Embedded Bill / Document Preview & Actions */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Attached Bill / Label</h2>
                <p className="text-xs text-slate-500 truncate max-w-[220px]">
                  {item.document_name || 'No document uploaded'}
                </p>
              </div>
              {docSource && (
                <button
                  type="button"
                  onClick={() => downloadStorageFile(docSource, item.document_name || item.name)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              )}
            </div>

            <StoragePreview urlOrPath={docSource} fileName={item.document_name || item.name} />

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
              {uploadingDoc ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  Uploading replacement...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4 text-emerald-600" />
                  {docSource ? 'Replace Document / Photo' : 'Upload Document / Photo'}
                </>
              )}
              <input
                type="file"
                accept="image/*,application/pdf"
                disabled={uploadingDoc}
                onChange={handleReplaceDocument}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete &ldquo;{item.name}&rdquo;?</h3>
                <p className="text-xs text-slate-500">
                  This removes the item, its reminders, and any stored document permanently.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

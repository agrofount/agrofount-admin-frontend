import {
  faBan,
  faBuilding,
  faChevronLeft,
  faChevronRight,
  faCircleCheck,
  faDownload,
  faEllipsisVertical,
  faHourglassHalf,
  faLocationDot,
  faPen,
  faPlus,
  faRotateRight,
  faSearch,
  faTrashCan,
  faTruckFast,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { ACTIONS, RESOURCES } from "../../constants/permissions";
import { apiClient } from "../../lib/apiClient";
import { usePermission } from "../Hooks/usePermission";
import { TableRowsSkeleton } from "../common/LoadingStates";
import ModalComponent from "../modals/ModalComponent";

const PAGE_LIMIT = 10;

const TYPE_OPTIONS = [
  { value: "manufacturer", label: "Manufacturer" },
  { value: "distributor", label: "Distributor" },
];

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

const TABS = [
  { label: "All Suppliers", filters: {} },
  { label: "Manufacturers", filters: { type: "manufacturer" } },
  { label: "Distributors", filters: { type: "distributor" } },
  { label: "Verified", filters: { status: "verified" } },
  { label: "Active", filters: { status: "active" } },
  { label: "Pending Approval", filters: { status: "pending" } },
  { label: "Suspended", filters: { status: "suspended" } },
];

const EMPTY_FORM = {
  name: "",
  email: "",
  phone: "",
  type: "manufacturer",
  status: "pending",
  city: "",
  state: "",
  address: "",
};

const labelFor = (options, value) =>
  options.find((option) => option.value === value)?.label || value || "Not provided";

const getInitials = (name) =>
  String(name || "NA")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const formatLocation = (supplier) =>
  [supplier.city, supplier.state].filter(Boolean).join(", ") || "Not provided";

const typeClassName = (type) =>
  type === "distributor" ? "bg-[#fff0e8] text-[#ff4d00]" : "bg-[#efe7ff] text-[#4014d6]";

const statusClassName = (status) => {
  if (status === "suspended") return "bg-[#ffe7e9] text-[#ef3340]";
  if (status === "pending") return "bg-[#fff2dc] text-[#f59e0b]";
  return "bg-[#dcf8e6] text-[#008f45]";
};

const errorMessage = (error, fallback) => {
  const message = error?.data?.message ?? error?.message;
  if (Array.isArray(message)) return message.join(", ");
  return message || fallback;
};

const StatCard = ({ label, value, icon, tone }) => (
  <section className="flex min-h-[88px] items-center gap-4 rounded-lg border border-[#e5e7eb] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,0.04)]">
    <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg text-base ${tone}`}>
      <FontAwesomeIcon icon={icon} />
    </div>
    <div className="min-w-0">
      <p className="text-xs font-medium text-[#344054]">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-normal text-[#101828]">{value}</p>
    </div>
  </section>
);

const Field = ({ label, required, children }) => (
  <label className="block text-xs font-medium text-[#344054]">
    {label}
    {required && <span className="text-red-600"> *</span>}
    <div className="mt-1">{children}</div>
  </label>
);

const inputClass =
  "w-full rounded-md border border-[#d0d5dd] bg-white px-3 py-2 text-sm text-[#101828] outline-none focus:border-[#008f45]";

const SupplierFormModal = ({ supplier, onClose, onSaved }) => {
  const isEdit = Boolean(supplier);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    setForm(
      supplier
        ? {
            name: supplier.name || "",
            email: supplier.email || "",
            phone: supplier.phone || "",
            type: supplier.type || "manufacturer",
            status: supplier.status || "pending",
            city: supplier.city || "",
            state: supplier.state || "",
            address: supplier.address || "",
          }
        : EMPTY_FORM,
    );
  }, [supplier]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name || !email) {
      setError("Name and email are required.");
      return;
    }
    // Optional fields are sent as undefined when blank so the backend never receives empty strings.
    const optional = (value) => (value.trim() ? value.trim() : undefined);
    const payload = {
      name,
      email,
      type: form.type,
      status: form.status,
      phone: optional(form.phone),
      city: optional(form.city),
      state: optional(form.state),
      address: optional(form.address),
    };
    try {
      setSubmitting(true);
      setError("");
      if (isEdit) {
        await apiClient.patch(`/suppliers/${encodeURIComponent(supplier.id)}`, payload);
      } else {
        await apiClient.post("/suppliers", payload);
      }
      toast.success(isEdit ? "Supplier updated." : "Supplier added.");
      onSaved();
    } catch (requestError) {
      setError(
        requestError?.status === 409
          ? "A supplier with this email already exists."
          : errorMessage(requestError, "Unable to save supplier."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalComponent
      isModalOpen
      onClose={() => !submitting && onClose()}
      title={isEdit ? "Edit supplier" : "Add supplier"}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" required>
            <input className={inputClass} value={form.name} onChange={set("name")} maxLength={200} />
          </Field>
          <Field label="Email" required>
            <input className={inputClass} type="email" value={form.email} onChange={set("email")} />
          </Field>
          <Field label="Phone">
            <input className={inputClass} value={form.phone} onChange={set("phone")} />
          </Field>
          <Field label="Type" required>
            <select className={inputClass} value={form.type} onChange={set("type")}>
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
          <Field label="City">
            <input className={inputClass} value={form.city} onChange={set("city")} />
          </Field>
          <Field label="State">
            <input className={inputClass} value={form.state} onChange={set("state")} />
          </Field>
          <Field label="Status">
            <select className={inputClass} value={form.status} onChange={set("status")}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Address">
          <textarea className={inputClass} rows={2} value={form.address} onChange={set("address")} />
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-[#d0d5dd] px-4 py-2 text-[13px] font-semibold text-[#344054] hover:bg-[#f9fafb]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#008f45] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#007a3b] disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? "Saving…" : isEdit ? "Save changes" : "Add supplier"}
          </button>
        </div>
      </form>
    </ModalComponent>
  );
};

const SuppliersOverview = () => {
  const { hasPermission, isAdmin } = usePermission();
  const canCreate = isAdmin || hasPermission(RESOURCES.SUPPLIERS, ACTIONS.CREATE);
  const canUpdate = isAdmin || hasPermission(RESOURCES.SUPPLIERS, ACTIONS.UPDATE);
  const canDelete = isAdmin || hasPermission(RESOURCES.SUPPLIERS, ACTIONS.DELETE);

  const [suppliers, setSuppliers] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState(TABS[0].label);
  const [searchInput, setSearchInput] = useState("");
  const [searchValue, setSearchValue] = useState("");
  const [page, setPage] = useState(1);
  const [formTarget, setFormTarget] = useState(undefined); // undefined closed, null add, object edit
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [exporting, setExporting] = useState(false);
  const searchTimeout = useRef();

  const filters = TABS.find((tab) => tab.label === activeTab)?.filters || {};

  const fetchSuppliers = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");
      const response = await apiClient.get("/suppliers", {
        params: {
          page,
          limit: PAGE_LIMIT,
          search: searchValue.trim() || undefined,
          ...filters,
        },
      });
      const body = response.data || {};
      setSuppliers(Array.isArray(body.data) ? body.data : []);
      setTotal(Number(body.total) || 0);
    } catch (requestError) {
      setSuppliers([]);
      setTotal(0);
      setError(errorMessage(requestError, "Unable to load suppliers."));
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, searchValue, activeTab]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await apiClient.get("/suppliers/stats");
      setStats(response.data || null);
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => () => clearTimeout(searchTimeout.current), []);

  const refresh = () => {
    fetchSuppliers();
    fetchStats();
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const shownFrom = total ? (page - 1) * PAGE_LIMIT + 1 : 0;
  const shownTo = total ? Math.min(page * PAGE_LIMIT, total) : 0;

  // If rows were removed and the current page no longer exists, step back.
  useEffect(() => {
    if (!isLoading && page > totalPages) setPage(totalPages);
  }, [isLoading, page, totalPages]);

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearchInput(value);
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setPage(1);
      setSearchValue(value);
    }, 300);
  };

  const changeStatus = async (supplier, status) => {
    try {
      setBusyId(supplier.id);
      await apiClient.patch(`/suppliers/${encodeURIComponent(supplier.id)}`, { status });
      toast.success(`${supplier.name} is now ${labelFor(STATUS_OPTIONS, status).toLowerCase()}.`);
      refresh();
    } catch (requestError) {
      toast.error(errorMessage(requestError, "Unable to update supplier status."));
    } finally {
      setBusyId("");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await apiClient.delete(`/suppliers/${encodeURIComponent(deleteTarget.id)}`);
      toast.success("Supplier deleted.");
      setDeleteTarget(null);
      refresh();
    } catch (requestError) {
      toast.error(errorMessage(requestError, "Unable to delete supplier."));
    } finally {
      setDeleting(false);
    }
  };

  // Export every supplier matching the current search and tab, not just the visible page.
  const handleExport = async () => {
    try {
      setExporting(true);
      const rows = [];
      let exportPage = 1;
      let exportTotal = 0;
      do {
        const response = await apiClient.get("/suppliers", {
          params: { page: exportPage, limit: 100, search: searchValue.trim() || undefined, ...filters },
        });
        const body = response.data || {};
        rows.push(...(Array.isArray(body.data) ? body.data : []));
        exportTotal = Number(body.total) || 0;
        exportPage += 1;
      } while (rows.length < exportTotal && exportPage <= 100);

      const headers = ["Supplier", "Email", "Phone", "Type", "City", "State", "Address", "Status"];
      const csv = [
        headers,
        ...rows.map((supplier) => [
          supplier.name,
          supplier.email,
          supplier.phone,
          labelFor(TYPE_OPTIONS, supplier.type),
          supplier.city,
          supplier.state,
          supplier.address,
          labelFor(STATUS_OPTIONS, supplier.status),
        ]),
      ]
        .map((row) =>
          row
            .map((cell) => {
              let text = String(cell ?? "");
              // Neutralise spreadsheet formula injection.
              if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
              return `"${text.replace(/"/g, '""')}"`;
            })
            .join(","),
        )
        .join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "suppliers.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      toast.error(errorMessage(requestError, "Unable to export suppliers."));
    } finally {
      setExporting(false);
    }
  };

  const statCards = [
    { label: "Total Suppliers", key: "total", icon: faUsers, tone: "bg-[#e7f7ed] text-[#008f45]" },
    { label: "Active Suppliers", key: "active", icon: faCircleCheck, tone: "bg-[#dcf8e6] text-[#00a85a]" },
    { label: "Manufacturers", key: "manufacturers", icon: faBuilding, tone: "bg-[#efe7ff] text-[#4014d6]" },
    { label: "Distributors", key: "distributors", icon: faTruckFast, tone: "bg-[#ffe9e6] text-[#ff4d00]" },
    { label: "Pending Verification", key: "pending", icon: faHourglassHalf, tone: "bg-[#fff4df] text-[#f5b822]" },
    { label: "Suspended", key: "suspended", icon: faBan, tone: "bg-[#ffe7e9] text-[#ef3340]" },
  ];

  const hasActions = canUpdate || canDelete;
  const columns = hasActions ? 5 : 4;
  const emptyMessage = searchValue.trim() || activeTab !== TABS[0].label
    ? "No suppliers match your search or filter."
    : "No suppliers yet.";

  return (
    <div className="space-y-5 text-[#101828]">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Suppliers</h1>
          <p className="mt-1 text-xs font-medium text-[#667085]">
            Manage and monitor all your suppliers in one place.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting || total === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#d0d5dd] bg-white px-5 text-sm font-semibold text-[#344054] shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FontAwesomeIcon icon={faDownload} />
            {exporting ? "Exporting…" : "Export"}
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setFormTarget(null)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#008f45] px-5 text-sm font-semibold text-white shadow-[0_8px_16px_rgba(0,143,69,0.18)]"
            >
              <FontAwesomeIcon icon={faPlus} />
              Add Supplier
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {statCards.map((card) => (
          <StatCard
            key={card.key}
            label={card.label}
            icon={card.icon}
            tone={card.tone}
            value={stats && Number.isFinite(Number(stats[card.key])) ? Number(stats[card.key]).toLocaleString("en-NG") : "—"}
          />
        ))}
      </div>

      <section className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.label);
                    setPage(1);
                  }}
                  className={`h-9 rounded-full border px-4 text-xs font-medium transition ${
                    activeTab === tab.label
                      ? "border-[#00a85a] bg-[#f0fbf5] text-[#101828]"
                      : "border-[#d0d5dd] bg-white text-[#344054] hover:border-[#00a85a]/50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex h-10 min-w-0 items-center rounded-md border border-[#d0d5dd] bg-white px-4 shadow-sm sm:w-[360px]">
              <input
                type="text"
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Search by name, email or location..."
                aria-label="Search suppliers"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#98a2b3]"
              />
              <FontAwesomeIcon icon={faSearch} className="text-[#667085]" />
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={refresh} className="inline-flex items-center gap-2 font-semibold underline">
              <FontAwesomeIcon icon={faRotateRight} />
              Try again
            </button>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-[#f8fafc] text-[11px] uppercase text-[#667085]">
              <tr>
                {["Supplier", "Type", "Location", "Status"].map((heading) => (
                  <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>
                ))}
                {hasActions && <th className="px-3 py-3 text-right font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableRowsSkeleton rows={6} columns={columns} />
              ) : suppliers.length ? (
                suppliers.map((supplier) => (
                  <tr
                    key={supplier.id}
                    className={`border-b border-[#eef2f6] text-xs last:border-0 hover:bg-[#fbfcfd] ${busyId === supplier.id ? "opacity-60" : ""}`}
                  >
                    <td className="px-3 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#18a957] text-xs font-semibold text-white">
                          {getInitials(supplier.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#101828]">{supplier.name}</p>
                          <p className="mt-0.5 truncate text-xs text-[#667085]">{supplier.email}</p>
                          {supplier.phone && <p className="mt-0.5 truncate text-xs text-[#667085]">{supplier.phone}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-medium ${typeClassName(supplier.type)}`}>
                        {labelFor(TYPE_OPTIONS, supplier.type)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[#475467]">
                      <FontAwesomeIcon icon={faLocationDot} className="mr-2 text-[#667085]" />
                      {formatLocation(supplier)}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-2 rounded-md px-3 py-1 text-xs font-medium ${statusClassName(supplier.status)}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {labelFor(STATUS_OPTIONS, supplier.status)}
                      </span>
                    </td>
                    {hasActions && (
                      <td className="px-3 py-3">
                        <div className="flex justify-end">
                          <Menu>
                            <MenuButton
                              aria-label={`Actions for ${supplier.name}`}
                              disabled={busyId === supplier.id}
                              className="grid h-8 w-8 place-items-center rounded-md border border-[#d0d5dd] text-[#101828] hover:bg-[#f2f4f7] disabled:opacity-50"
                            >
                              <FontAwesomeIcon icon={faEllipsisVertical} />
                            </MenuButton>
                            <MenuItems anchor="bottom end" className="z-20 mt-1 w-48 rounded-md border border-[#e5e7eb] bg-white p-1 text-sm shadow-lg">
                              {canUpdate && (
                                <MenuItem>
                                  <button type="button" onClick={() => setFormTarget(supplier)} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[#344054] data-[focus]:bg-gray-50">
                                    <FontAwesomeIcon icon={faPen} className="w-4" /> Edit
                                  </button>
                                </MenuItem>
                              )}
                              {canUpdate && supplier.status !== "verified" && supplier.status !== "active" && (
                                <MenuItem>
                                  <button type="button" onClick={() => changeStatus(supplier, "verified")} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[#344054] data-[focus]:bg-gray-50">
                                    <FontAwesomeIcon icon={faCircleCheck} className="w-4" /> Verify
                                  </button>
                                </MenuItem>
                              )}
                              {canUpdate && supplier.status !== "suspended" && (
                                <MenuItem>
                                  <button type="button" onClick={() => changeStatus(supplier, "suspended")} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[#344054] data-[focus]:bg-gray-50">
                                    <FontAwesomeIcon icon={faBan} className="w-4" /> Suspend
                                  </button>
                                </MenuItem>
                              )}
                              {canUpdate && supplier.status === "suspended" && (
                                <MenuItem>
                                  <button type="button" onClick={() => changeStatus(supplier, "active")} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-[#344054] data-[focus]:bg-gray-50">
                                    <FontAwesomeIcon icon={faRotateRight} className="w-4" /> Reactivate
                                  </button>
                                </MenuItem>
                              )}
                              {canDelete && (
                                <MenuItem>
                                  <button type="button" onClick={() => setDeleteTarget(supplier)} className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-red-600 data-[focus]:bg-red-50">
                                    <FontAwesomeIcon icon={faTrashCan} className="w-4" /> Delete
                                  </button>
                                </MenuItem>
                              )}
                            </MenuItems>
                          </Menu>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns} className="px-4 py-16 text-center text-sm text-[#667085]">
                    {error ? "Suppliers could not be loaded." : emptyMessage}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-[#eef2f6] px-1 pt-4 text-sm text-[#667085] md:flex-row md:items-center md:justify-between">
          <p>Showing {shownFrom} to {shownTo} of {total} suppliers</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page === 1 || isLoading}
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              className="grid h-9 w-9 place-items-center rounded-md border border-[#d0d5dd] bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faChevronLeft} />
            </button>
            <span className="px-2 text-[#344054]">Page {page} of {totalPages}</span>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
              className="grid h-9 w-9 place-items-center rounded-md border border-[#d0d5dd] bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faChevronRight} />
            </button>
          </div>
        </div>
      </section>

      {formTarget !== undefined && (
        <SupplierFormModal
          supplier={formTarget}
          onClose={() => setFormTarget(undefined)}
          onSaved={() => {
            setFormTarget(undefined);
            refresh();
          }}
        />
      )}

      <ModalComponent
        isModalOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete this supplier?"
      >
        <p className="text-sm text-[#475467]">
          {deleteTarget?.name} will be removed from the supplier list.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
            className="rounded-lg border border-[#d0d5dd] px-4 py-2 text-[13px] font-semibold text-[#344054] hover:bg-[#f9fafb]"
          >
            Keep supplier
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={confirmDelete}
            className="rounded-lg bg-red-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Delete supplier"}
          </button>
        </div>
      </ModalComponent>
    </div>
  );
};

export default SuppliersOverview;

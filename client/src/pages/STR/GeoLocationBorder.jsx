import { useCallback, useEffect, useState } from "react";
import {
    AddGeoLocationBorderModal,
    DeleteModal,
    EditGeoLocationBorderModal,
} from "../../components";
import apiRequest from "../../lib/apiRequest";
import { Dialog, Transition } from "@headlessui/react";
import { Fragment } from "react";

// ─── Lookup maps ─────────────────────────────────────────────────────────────
const codeToDescription = {
    MLCFTBC01: "Land Borders",
    MLCFTBC02: "Mandera (closed)",
    MLCFTBC03: "Liboi (closed)",
    MLCFTBC04: "Kiunga (closed)",
    MLCFTBC05: "Lunga-lunga OSBPs",
    MLCFTBC06: "Taveta OSBPs",
    MLCFTBC07: "Loitokotok",
    MLCFTBC08: "Namanga OSBPs",
    MLCFTBC09: "Isebania OSBPs",
    MLCFTBC10: "Sand river gate (closed)",
    MLCFTBC11: "Muhuru-bay",
    MLCFTBC12: "Malaba OSBPs",
    MLCFTBC13: "Busia OSBPs",
    MLCFTBC14: "Lwakhakha",
    MLCFTBC15: "Suam",
    MLCFTBC16: "Moyale OSBPs",
    MLCFTBC17: "Nadapal",
    MLCFTBC18: "Maritime Borders",
    MLCFTBC19: "Kilindini",
    MLCFTBC20: "Kilifi",
    MLCFTBC21: "Shimoni",
    MLCFTBC22: "Lamu",
    MLCFTBC23: "Kisumu pier",
    MLCFTBC24: "Mbita",
    MLCFTBC25: "Ngomeni (closed)",
    MLCFTBC26: "Vanga",
    MLCFTBC27: "Oldport",
    MLCFTBC28: "Malindi",
    MLCFTBC29: "Air Borders",
    MLCFTBC30: "Jomo Kenyatta International Airport",
    MLCFTBC31: "Mombasa International Airport",
    MLCFTBC32: "Kisumu International Airport",
    MLCFTBC33: "Malindi Airport",
    MLCFTBC34: "Eldoret International Airport",
    MLCFTBC35: "Wilson Airport",
    MLCFTBC36: "Wajir Airport",
    MLCFTBC37: "Lokichogio",
    MLCFTBC38: "Isiolo airport",
    MLCFTBC39: "Other",
    MLCFTAG01: "Super Agent",
    MLCFTAG02: "Agent",
    MLCFTTTO1: "Deposit",
    MLCFTTTO2: "Withdrawal",
    MLCFTTTO3: "Transfers",
    MLCFTTTO4: "Any other",
};
const getDesc = (code) => codeToDescription[code] || code;

// ─── CSV Parser (handles quoted fields with commas) ───────────────────────────
const parseCsvLine = (line) => {
    const values = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"') {
                if (i + 1 < line.length && line[i + 1] === '"') { current += '"'; i++; }
                else { inQuotes = false; }
            } else { current += ch; }
        } else {
            if (ch === '"') { inQuotes = true; }
            else if (ch === ',') { values.push(current.trim()); current = ""; }
            else { current += ch; }
        }
    }
    values.push(current.trim());
    return values;
};

const parseCSV = (csvText) => {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const headers = parseCsvLine(lines[0]);
    return lines.slice(1).map((line) => {
        const values = parseCsvLine(line);
        return headers.reduce((obj, h, i) => { obj[h] = values[i] ?? ""; return obj; }, {});
    });
};

// ─── Transaction‐type code mapping (CSV → Prisma enum) ───────────────────────
const TRANSACTION_TYPE_MAP = {
    "MLCFTTT01": "MLCFTTTO1",
    "MLCFTTT02": "MLCFTTTO2",
    "MLCFTTT03": "MLCFTTTO3",
    "MLCFTTT04": "MLCFTTTO4",
};

const mapTransactionType = (code) => TRANSACTION_TYPE_MAP[code] || code;

const parseNumericOrNull = (value) => {
    if (value == null || value === "" || value === "-") return null;
    const cleaned = String(value).replace(/,/g, "");
    const num = Number(cleaned);
    return isNaN(num) ? null : num;
};

// ─── Inline CSV Upload Modal ──────────────────────────────────────────────────
function UploadGeoLocationBorderModal({ isOpen, setIsOpen, onRecordAdded }) {
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");

    function closeModal() { setIsOpen(false); setErr(""); setFile(null); }

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) { setErr("Please select a CSV file."); return; }
        setLoading(true);
        setErr("");
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const jsonData = parseCSV(event.target.result);
                const mappedData = jsonData.map((row) => ({
                    pspId: String(row["PSP ID"] || row["PSP_ID"] || row.pspId || "0800002").trim(),
                    reportingDate: String(row["Reporting date"] || row["Reporting Date"] || row["REPORTING_DATE"] || row.reportingDate || "").trim(),
                    borderPoint: String(row["Border points"] || row.borderPoint || ""),
                    agentType: String(row["Agent type"] || row.agentType || ""),
                    transactionType: mapTransactionType(String(row["Transaction type"] || row.transactionType || "")),
                    numberOfTransactions: parseNumericOrNull(row["Number of transactions"] ?? row.numberOfTransactions),
                    valueOfTransactions: parseNumericOrNull(row["Value of transactions"] ?? row.valueOfTransactions),
                }));
                await apiRequest.post("/geo-location-border", mappedData);
                onRecordAdded();
                closeModal();
            } catch (error) {
                setErr(error.response?.data?.message || "Error uploading file.");
            } finally {
                setLoading(false);
            }
        };
        reader.readAsText(file);
    };

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-10" onClose={closeModal}>
                <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-200" leaveFrom="opacity-100" leaveTo="opacity-0">
                    <div className="fixed inset-0 bg-black/25" />
                </Transition.Child>
                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        <Transition.Child as={Fragment} enter="ease-out duration-300" enterFrom="opacity-0 scale-95" enterTo="opacity-100 scale-100" leave="ease-in duration-200" leaveFrom="opacity-100 scale-100" leaveTo="opacity-0 scale-95">
                            <Dialog.Panel className="w-full max-w-xl transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                                <Dialog.Title as="h2" className="text-2xl font-bold text-gray-900 mb-4">
                                    Bulk Upload Geographical Location (Border)
                                </Dialog.Title>
                                <form onSubmit={handleSubmit} encType="multipart/form-data">
                                    <div className="mb-4">
                                        <label htmlFor="geoCSVFile" className="block text-sm font-semibold mb-2">
                                            Select CSV File
                                        </label>
                                        <input
                                            type="file"
                                            id="geoCSVFile"
                                            accept=".csv"
                                            onChange={(e) => setFile(e.target.files[0])}
                                            required
                                            className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 focus:outline-none p-2"
                                        />
                                        <p className="mt-2 text-xs text-gray-500">
                                            CSV columns: <span className="font-mono">Reporting Date, Border points, Agent type, Transaction type, Number of transactions, Value of transactions</span>
                                        </p>
                                        <p className="mt-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded px-3 py-1.5">
                                            Note: Please do not include a <span className="font-mono font-semibold">Row ID</span> column in the CSV file.
                                        </p>
                                    </div>
                                    <div className="mt-4">
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="inline-flex justify-center rounded-md border border-transparent bg-blue-100 px-4 py-2 text-sm font-medium text-blue-900 hover:bg-blue-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {loading ? "Uploading..." : "Upload CSV"}
                                        </button>
                                    </div>
                                </form>
                                {err && <p className="text-red-400 italic mt-2">{err}</p>}
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition>
    );
}

// ─── Table Header ─────────────────────────────────────────────────────────────
function GeoLocationBorderHeader() {
    const cols = [
        "Reporting Date", "Border Point", "Agent Type",
        "Transaction Type", "No. of Transactions", "Value (KES)",
        "Edit", "Delete",
    ];
    return (
        <thead className="bg-gray-50">
            <tr>
                {cols.map((c) => (
                    <th key={c} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {c}
                    </th>
                ))}
            </tr>
        </thead>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const GeoLocationBorder = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isCsvOpen, setIsCsvOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deleteRowId, setDeleteRowId] = useState(null);
    const [reportingDate, setReportingDate] = useState("");

    const openEditModal = (record) => {
        setSelectedRecord(record);
        setIsEditOpen(true);
    };

    const openDeleteModal = (rowId) => {
        setDeleteRowId(rowId);
        setIsDeleteOpen(true);
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const endpoint = reportingDate
                ? `/geo-location-border/${reportingDate}`
                : "/geo-location-border";
            const res = await apiRequest.get(endpoint);
            setData(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching Geo Location Border data:", err);
            setError(err.response?.data?.message || "Failed to fetch Geographical Location (Border) data.");
        } finally {
            setLoading(false);
        }
    }, [reportingDate]);

    useEffect(() => { fetchData(); }, [fetchData]);

    return (
        <div className="max-w-[1440px] w-full mx-auto py-10 overflow-hidden">
            <div className="flex justify-center flex-col gap-5 w-full">
                <h2 className="text-3xl text-center">AML/CFT Geographical Location Analysis (Border)</h2>

                {/* Filter bar */}
                <div className="p-4 flex items-center justify-center gap-4 flex-wrap">
                    <div className="flex gap-2 items-center">
                        <h5 className="font-semibold">Select a Reporting Date:</h5>
                        <input
                            type="date"
                            className="border border-red-500 rounded px-2 py-1"
                            value={reportingDate}
                            onChange={(e) => setReportingDate(e.target.value)}
                        />
                        {reportingDate && (
                            <button
                                type="button"
                                onClick={() => setReportingDate("")}
                                className="text-xs text-gray-500 underline"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                <div className="mx-auto max-w-2xl bg-amber-50 border border-amber-300 text-amber-800 rounded-md px-4 py-2 text-sm text-center">
                    <span className="font-semibold">Note:</span> Do not include a{" "}
                    <span className="font-mono font-semibold">Row ID</span> column in CSV
                    files uploaded for this report.
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="flex-center p-4">
                            <p className="text-base italic text-gray-500">Loading...</p>
                        </div>
                    ) : error ? (
                        <div className="flex-center p-4">
                            <p className="text-base font-semibold italic text-red-500">{error}</p>
                        </div>
                    ) : data.length > 0 ? (
                        <table className="border-collapse w-full mb-10">
                            <GeoLocationBorderHeader />
                            <tbody>
                                {data.map((item) => (
                                    <tr key={item.rowId} className="border-b hover:bg-gray-50">
                                        <td className="px-6 py-4 text-sm text-gray-900">{item.reportingDate}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{getDesc(item.borderPoint)}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{getDesc(item.agentType)}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{getDesc(item.transactionType)}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{(item.numberOfTransactions ?? 0).toLocaleString()}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">
                                            {(item.valueOfTransactions ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <button
                                                type="button"
                                                className="bg-gray-400 border-none px-2.5 py-1 rounded text-white hover:bg-gray-500"
                                                onClick={() => openEditModal(item)}
                                            >
                                                Edit
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 text-sm">
                                            <button
                                                type="button"
                                                className="bg-red-400 border-none px-2.5 py-1 rounded text-white hover:bg-red-500"
                                                onClick={() => openDeleteModal(item.rowId)}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="flex-center p-4">
                            <p className="text-lg font-semibold italic text-red-500">
                                {reportingDate ? `No data found for: ${reportingDate}` : "No records found."}
                            </p>
                        </div>
                    )}
                </div>

                {/* Action buttons */}
                <div className="flex-center gap-20">
                    <button
                        onClick={() => setIsAddOpen(true)}
                        type="button"
                        className="border px-5 py-1 w-fit rounded-md transition-all hover:bg-gray-400 hover:text-white duration-300"
                    >
                        Add
                    </button>
                    <button
                        onClick={() => setIsCsvOpen(true)}
                        type="button"
                        className="border px-5 py-1 w-fit rounded-md transition-all hover:bg-gray-400 hover:text-white duration-300"
                    >
                        Bulk Add
                    </button>
                </div>
            </div>

            <AddGeoLocationBorderModal
                isOpen={isAddOpen}
                setIsOpen={setIsAddOpen}
                onRecordAdded={fetchData}
            />
            <UploadGeoLocationBorderModal
                isOpen={isCsvOpen}
                setIsOpen={setIsCsvOpen}
                onRecordAdded={fetchData}
            />
            <EditGeoLocationBorderModal
                isOpen={isEditOpen}
                setIsOpen={setIsEditOpen}
                record={selectedRecord}
                onRecordAdded={fetchData}
            />
            <DeleteModal
                isDeleteModalOpen={isDeleteOpen}
                setIsDeleteModalOpen={setIsDeleteOpen}
                endPoint={deleteRowId ? `/geo-location-border/${deleteRowId}` : ""}
                onRecordAdded={fetchData}
            />
        </div>
    );
};

export default GeoLocationBorder;

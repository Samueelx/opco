import { useCallback, useEffect, useState } from "react";
import {
  AddSuspiciousTransactionModal,
  SuspiciousTransactionsHeader,
  SuspiciousTransactionsRow,
  UploadSuspiciousTransactionsModal,
} from "../../components";
import apiRequest from "../../lib/apiRequest";

const SuspiciousTransactions = () => {
  const [suspiciousTransactions, setSuspiciousTransactions] = useState([]);
  const [reportingDate, setReportingDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  let [isOpen, setIsOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  function openModal(type) {
    type === "add" ? setIsOpen(true) : setCsvOpen(true);
  }

  const fetchSuspiciousTransactionsData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const endpoint = reportingDate
        ? `/suspicious-transactions/${reportingDate}`
        : "/suspicious-transactions";
      const response = await apiRequest.get(endpoint);
      setSuspiciousTransactions(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Failed to fetch Suspicious Transactions."
      );
    } finally {
      setLoading(false);
    }
  }, [reportingDate]);

  useEffect(() => {
    fetchSuspiciousTransactionsData();
  }, [fetchSuspiciousTransactionsData]);

  return (
    <div className="max-w-[1440px] w-full mx-auto py-10 overflow-hidden">
      <div className="flex justify-center flex-col gap-5 w-full">
        <h2 className="text-3xl text-center">
          Suspicious Transaction Filed (STR)
        </h2>
        <div className="p-4 flex items-center justify-center gap-4 flex-wrap">
          <div className="flex gap-2 items-center">
            <h5 className="font-semibold">Select a Reporting Date: </h5>
            <input
              type="date"
              name="reportingDate"
              id="reportingDate"
              className="border border-red-500 rounded px-2 py-1"
              value={reportingDate}
              onChange={(e) => {
                setReportingDate(e.target.value);
              }}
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
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex-center p-4">
              <p className="text-base italic text-gray-500">Loading...</p>
            </div>
          ) : error ? (
            <div className="flex-center p-4">
              <p className="text-base font-semibold italic text-red-500">{error}</p>
            </div>
          ) : suspiciousTransactions.length > 0 ? (
            <table className="border-collapse w-full mb-10">
              <SuspiciousTransactionsHeader />
              <tbody>
                {suspiciousTransactions.map((transaction) => (
                  <SuspiciousTransactionsRow
                    key={transaction.rowId}
                    transaction={transaction}
                    onRecordAdded={fetchSuspiciousTransactionsData}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex-center p-4">
              <p className="text-lg font-semibold italic text-red-500">
                {reportingDate ? (
                  <>
                    No data found for:{" "}
                    <span className="text-red-600 font-extrabold ml-2">
                      {reportingDate}
                    </span>
                  </>
                ) : (
                  "No records found."
                )}
              </p>
            </div>
          )}
        </div>
        <div className="flex-center gap-20">
          <button
            onClick={() => openModal("add")}
            type="button"
            className="border px-5 py-1 w-fit rounded-md transition-all hover:bg-gray-400 hover:text-white duration-300"
          >
            Add
          </button>
          <button
            onClick={() => openModal("csv")}
            type="button"
            className="border px-5 py-1 w-fit rounded-md transition-all hover:bg-gray-400 hover:text-white duration-300"
          >
            Bulk Add
          </button>
        </div>
      </div>
      <AddSuspiciousTransactionModal
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        onRecordAdded={fetchSuspiciousTransactionsData}
      />
      <UploadSuspiciousTransactionsModal
        isOpen={csvOpen}
        setIsOpen={setCsvOpen}
        onRecordAdded={fetchSuspiciousTransactionsData}
      />
    </div>
  );
};

export default SuspiciousTransactions;
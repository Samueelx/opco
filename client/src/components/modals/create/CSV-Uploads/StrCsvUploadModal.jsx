/* eslint-disable react/prop-types */
import { Dialog, Transition } from "@headlessui/react";
import { Fragment, useRef, useState } from "react";
import apiRequest from "../../../../lib/apiRequest";

export default function StrCsvUploadModal({
  isOpen,
  setIsOpen,
  onRecordAdded,
  title,
  endpoint,
  columnsHint,
  extraHint,
}) {
  const [err, setErr] = useState("");
  const [rowErrors, setRowErrors] = useState([]);
  const [partialSummary, setPartialSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);

  const resetState = () => {
    setErr("");
    setRowErrors([]);
    setPartialSummary("");
    setFile(null);
    setLoading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  function closeModal() {
    resetState();
    setIsOpen(false);
  }

  const handleFileChange = (e) => {
    setErr("");
    setRowErrors([]);
    setPartialSummary("");
    setFile(e.target.files?.[0] || null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setRowErrors([]);
    setPartialSummary("");

    if (!file) {
      setErr("Please select a CSV file first.");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await apiRequest.post(endpoint, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (response.status === 207) {
        setPartialSummary(
          response.data?.message || "Some rows failed to import."
        );
        setRowErrors(
          Array.isArray(response.data?.errors) ? response.data.errors : []
        );
        onRecordAdded();
        setLoading(false);
        return;
      }

      onRecordAdded();
      closeModal();
    } catch (error) {
      const data = error.response?.data;
      setErr(data?.message || "Error uploading CSV file.");
      setRowErrors(Array.isArray(data?.errors) ? data.errors : []);
      setLoading(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={closeModal}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-3xl transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                <Dialog.Title
                  as="h2"
                  className="text-2xl font-bold text-gray-900"
                >
                  {title}
                </Dialog.Title>

                <form
                  className="mt-4"
                  onSubmit={handleSubmit}
                  encType="multipart/form-data"
                >
                  <div className="mb-4">
                    <label
                      htmlFor="str-csv-file"
                      className="block text-sm font-semibold mb-2"
                    >
                      Select CSV File
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      name="file"
                      id="str-csv-file"
                      accept=".csv,.tsv,.txt"
                      onChange={handleFileChange}
                      required
                      className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50 focus:outline-none p-2"
                    />
                    {columnsHint && (
                      <p className="mt-2 text-xs text-gray-600">
                        <span className="font-semibold">Expected columns:</span>{" "}
                        <span className="font-mono">{columnsHint}</span>
                      </p>
                    )}
                    {extraHint && (
                      <p className="mt-1 text-xs text-gray-500">{extraHint}</p>
                    )}
                    <p className="mt-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded px-3 py-1.5">
                      Note: Please do not include a{" "}
                      <span className="font-mono font-semibold">Row ID</span>{" "}
                      column in the CSV file (if present in legacy templates, it
                      will be ignored automatically).
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex justify-center rounded-md border border-transparent bg-blue-100 px-4 py-2 text-sm font-medium text-blue-900 hover:bg-blue-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? "Uploading CSV..." : "Upload CSV"}
                    </button>
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={loading}
                      className="inline-flex justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Close
                    </button>
                  </div>
                </form>

                {partialSummary && (
                  <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="font-semibold">{partialSummary}</p>
                  </div>
                )}

                {err && (
                  <div className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                    <p className="font-semibold">{err}</p>
                  </div>
                )}

                {rowErrors.length > 0 && (
                  <div className="mt-3 max-h-48 overflow-y-auto rounded-md border border-red-200 bg-white p-3">
                    <p className="text-xs font-semibold text-gray-700 mb-1.5">
                      Row errors ({rowErrors.length}):
                    </p>
                    <ul className="space-y-1 text-xs text-red-700 list-disc pl-4">
                      {rowErrors.map((item, idx) => (
                        <li key={`${item.rowNumber ?? idx}-${idx}`}>
                          {item.rowNumber ? (
                            <span className="font-semibold">
                              Row {item.rowNumber}:{" "}
                            </span>
                          ) : null}
                          {item.reason || String(item)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

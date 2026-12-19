/* eslint-disable react/prop-types */
import StrCsvUploadModal from "./StrCsvUploadModal";

export default function UploadSuspiciousTransactionsModal({
  isOpen,
  setIsOpen,
  onRecordAdded,
}) {
  return (
    <StrCsvUploadModal
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      onRecordAdded={onRecordAdded}
      title="Upload Suspicious Transactions CSV"
      endpoint="/suspicious-transactions/upload-csv"
      columnsHint="PSP ID, Reporting date, Transaction Flag, Number of ML-related STRs reported, Number of TF-related STRs reported, Number of PF-related STRs reported, No of transactions above USD 15,000, Total value of transactions above USD 15,000 in Ksh'000"
      extraHint="Use DD/MM/YYYY for Reporting date (converted to YYYY-MM-DD automatically). Transaction Flag accepts MLCFTFC01/MLCFTFC02 or Suspicious/Cash."
    />
  );
}

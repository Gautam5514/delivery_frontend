import CopyCode from "./CopyCode";

export const metadata = { title: "Copy your code", robots: { index: false } };

// The "Copy code" button in our emails opens this page: emails cannot copy text themselves.
export default function CopyCodePage() {
  return <CopyCode />;
}

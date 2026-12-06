export default function Toast({ msg, kind }) {
  return <div className={`toast ${kind}`}>{msg}</div>;
}

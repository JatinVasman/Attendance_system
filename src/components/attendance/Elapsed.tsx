const pad = (n: number) => String(n).padStart(2, "0");

export function Elapsed({ seconds }: { seconds: number }) {
  return (
    <>
      {Math.floor(seconds / 3600)}:{pad(Math.floor(seconds / 60) % 60)}
      <span className="text-2xl text-faint">:{pad(seconds % 60)}</span>
    </>
  );
}

import { ErrorBoundary } from "./ErrorBoundary";
import { Welcome } from "./features/welcome/Welcome";

export function App() {
  return (
    <ErrorBoundary>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Welcome />
      </main>
    </ErrorBoundary>
  );
}

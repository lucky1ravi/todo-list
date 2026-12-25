import { ErrorBoundary } from "./ErrorBoundary";
import { TasksPage } from "./features/tasks/TasksPage";

export function App() {
  return (
    <ErrorBoundary>
      <TasksPage />
    </ErrorBoundary>
  );
}

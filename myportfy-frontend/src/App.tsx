import { QueryClientProvider } from "@tanstack/react-query";

import { MyRoutes } from "./Routes";
import { queryClient } from "./shared/api/query-client";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MyRoutes />
    </QueryClientProvider>
  );
}

export default App;

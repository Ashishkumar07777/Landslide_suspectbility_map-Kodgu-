import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Dashboard from "./pages/Dashboard";
import UserLogin from "./pages/UserLogin";
import OfficialLogin from "./pages/OfficialLogin";
import MapPage from "./pages/MapPage";
import Upload from "./pages/Upload";
import Alerts from "./pages/Alerts";
import Broadcast from "./pages/Broadcast";
import NotFound from "./pages/not-found";

import { AppLayout } from "./components/layout/AppLayout";

const queryClient = new QueryClient();

const LOGIN_PATHS = ["/login", "/official-login"];

function Router() {
  return (
    <AppLayout loginPaths={LOGIN_PATHS}>
      <Switch>
        <Route path="/login" component={UserLogin} />
        <Route path="/official-login" component={OfficialLogin} />
        <Route path="/" component={Dashboard} />
        <Route path="/map" component={MapPage} />
        <Route path="/upload" component={Upload} />
        <Route path="/alerts" component={Alerts} />
        <Route path="/broadcast" component={Broadcast} />
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

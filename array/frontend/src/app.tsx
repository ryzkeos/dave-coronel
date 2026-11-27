import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ConfirmProvider } from "./components/common/confirm_provider";
import { ToastProvider } from "./components/common/toast_provider";
import { MainLayout } from "./layouts/main_layout";
import { HomePage } from "./pages/home_page";
import { LoginPage } from "./pages/login_page";
import { NotFoundPage } from "./pages/not_found_page";
import { SettingsPage } from "./pages/settings_page";
import { SignupPage } from "./pages/signup_page";
import { TaskListPage } from "./pages/task_list_page";
import { RequireAuth } from "./routes/require_auth";
import { AuthProvider } from "./state/auth_context";
import { ThemeProvider } from "./state/theme_context";

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<MainLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="login" element={<LoginPage />} />
                  <Route path="signup" element={<SignupPage />} />
                  <Route element={<RequireAuth />}>
                    <Route path="upcoming" element={<TaskListPage kind="upcoming" />} />
                    <Route path="completed" element={<TaskListPage kind="completed" />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

import { Navigate, Route, Routes } from 'react-router-dom';
import { BrowseLayout } from './components/browse_layout';
import { AuthPage } from './pages/auth_page';
import { CoverPage } from './pages/cover_page';
import { NotFoundPage } from './pages/not_found_page';
import { SearchPage } from './pages/search_page';
import { CoursePage } from './pages/course_page';
import { ProgramPage } from './pages/program_page';
import { ProgramsPage } from './pages/programs_page';
import { SemesterPage } from './pages/semester_page';
import { YearLevelPage } from './pages/year_level_page';
import { UsersPage } from './pages/users_page';
import { ProfilePage } from './pages/profile_page';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<CoverPage />} />
      <Route element={<BrowseLayout />}>
        <Route path="browse" element={<ProgramsPage />} />
        <Route path="programs/:program_id" element={<ProgramPage />} />
        <Route path="year_levels/:year_level_id" element={<YearLevelPage />} />
        <Route path="semesters/:semester_id" element={<SemesterPage />} />
        <Route path="courses/:course_id" element={<CoursePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="signup" element={<AuthPage mode="signup" />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="admin" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

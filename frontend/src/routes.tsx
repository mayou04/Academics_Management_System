/**
 * Routes configuration for the application
 * TP: GPT-4.1 - Updated navigation to use /search for user profiles and adjusted routes accordingly
 */
import { type RouteObject, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import RoleBasedRoute from "@/components/RoleBasedRoute";
import Layout from "@/components/Layout";
import { UserRole } from "@shared/user";
import LoginPage from "@/pages/login/LoginPage";
import CourseCatalogPage from "@/pages/course-catalog/CourseCatalogPage";
import AdvisorDashboardPage from "@/pages/advisory/AdvisorDashboardPage";
import UserSearchPage from "@/pages/user-search/UserSearchPage";
import MyClassPage from "@/pages/MyClassPage";
import ConsolePage from "@/pages/console/ConsolePage";
import ProfilePage from "@/pages/profile/ProfilePage";
import ClassSearchPage from "@/pages/class-search/ClassSearchPage";
import InstructorRosterPage from "@/pages/instructor-roster/InstructorRosterPage";
import AdvisorRosterPage from "@/pages/roster/AdvisorRosterPage";
import DateSettingsPage from "@/pages/DateSettingsPage";
import DeclareProgramPage from "@/pages/programs/DeclareProgramPage";
import PlaceRegistrationHoldPage from "@/pages/holds/PlaceRegistrationHoldPage";
import CourseRegistrationPage from "@/pages/CourseRegistrationPage";
import NotFound from "@/pages/NotFound";

const routes: RouteObject[] = [
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    // This is the key change: ProtectedRoute is a parent element.
    // All its children are protected routes.
    element: <ProtectedRoute />,
    children: [
      {
        // Nest a main UI Layout here if you have one
        element: <Layout />,
        children: [
          {
            path: "/",
            element: <Navigate to="/profile" replace />,
          },
          {
            path: "profile",
            element: <ProfilePage />,
          },
          {
            path: "course-catalog",
            element: <CourseCatalogPage />,
          },
          {
            path: "class-search",
            element: <ClassSearchPage />,
          },
          {
            element: <RoleBasedRoute allowedRoles={[UserRole.Student]} />,
            children: [
              {
                path: "course-registration",
                element: <CourseRegistrationPage />,
              },
              {
                path: "programs/declare",
                element: <DeclareProgramPage />,
              },
            ],
          },
          {
            element: <RoleBasedRoute allowedRoles={[UserRole.Instructor]} />,
            children: [
              {
                path: "my-class",
                element: <MyClassPage />,
              },
              {
                path: "instructor/roster",
                element: <InstructorRosterPage />,
              },
            ],
          },
          {
            element: <RoleBasedRoute allowedRoles={[UserRole.Registrar]} />,
            children: [
              {
                path: "console/*",
                element: <ConsolePage />,
              },
              {
                path: "settings/date",
                element: <DateSettingsPage />,
              },
            ],
          },
          {
            element: <RoleBasedRoute allowedRoles={[UserRole.AcademicAdvisor, UserRole.Registrar]} />,
            children: [
              {
                path: "user-search",
                children: [
                  {
                    index: true,
                    element: <UserSearchPage />,
                  },
                  {
                    path: ":sbuid",
                    element: <ProfilePage />,
                  },
                ],
              },
            ],
          },
          {
            element: <RoleBasedRoute allowedRoles={[UserRole.AcademicAdvisor, UserRole.Registrar]} />,
            children: [
              {
                path: "advisor/review",
                element: <AdvisorDashboardPage />,
              },
              {
                path: "advisor/requests",
                element: <AdvisorDashboardPage />,
              },
              {
                path: "advisor/holds",
                element: <PlaceRegistrationHoldPage />,
              },
              {
                path: "advisor/roster",
                element: <AdvisorRosterPage />,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    // Fallback route to redirect any unknown paths to the homepage
    path: "*",
    element: <NotFound />,
  },
];

export default routes;

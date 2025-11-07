import { type RouteObject, Navigate } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import Layout from "@/components/Layout";
import LoginPage from "@/pages/login/LoginPage";
import CourseCatalogPage from "@/pages/course-catalog/CourseCatalogPage";
import AdvisorDashboardPage from "@/pages/advisory/AdvisorDashboardPage";
import UserSearchPage from "@/pages/user-search/UserSearchPage";
import MyClassPage from "@/pages/MyClassPage";
import ConsolePage from "@/pages/console/ConsolePage";
import ProfilePage from "@/pages/profile/ProfilePage";
import Test from "@/pages/sample/Test";
import Users from "@/pages/sample/Users";
import ClassSearchPage from "@/pages/class-search/ClassSearchPage";
import InstructorRosterPage from "@/pages/instructor-roster/InstructorRosterPage";
import AdvisorRosterPage from "@/pages/roster/AdvisorRosterPage";
import DateSettingsPage from "@/pages/DateSettingsPage";
import DeclareProgramPage from "@/pages/programs/DeclareProgramPage";
import PlaceRegistrationHoldPage from "@/pages/holds/PlaceRegistrationHoldPage";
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
            children: [
              {
                index: true,
                element: <ProfilePage />,
              },
              {
                path: ":userId",
                element: <ProfilePage />,
              },
            ],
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
            path: "my-class",
            element: <MyClassPage />,
          },
          {
            path: "instructor/roster",
            element: <InstructorRosterPage />,
          },
          {
            path: "advisor/roster",
            element: <AdvisorRosterPage />,
          },
          {
            path: "console/*",
            element: <ConsolePage />,
          },

          {
            path: "user-search",
            element: <UserSearchPage />,
          },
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
            path: "programs/declare",
            element: <DeclareProgramPage />,
          },
          {
            path: "settings/date",
            element: <DateSettingsPage />,
          },
          {
            path: "sample",
            children: [
              {
                path: "test/*",
                element: <Test />,
              },
              {
                path: "users",
                element: <Users />,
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

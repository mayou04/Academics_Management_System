import type { RouteObject } from "react-router-dom";
import { Navigate } from "react-router-dom";
import RequireAuth from "@/components/misc/RequireAuth";
import NotFound from "@/pages/NotFound";
import Test from "@/pages/sample/Test";
import Users from "@/pages/sample/Users";
import Layout from "@/components/Layout";
import ProfilePage from "@/pages/ProfilePage";
import LoginPage from "@/pages/LoginPage";
import CourseCatalogPage from "@/pages/CourseCatalogPage";

const routes: RouteObject[] = [
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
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
    ],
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
  {
    path: "*",
    element: <NotFound />,
  },
];

export default routes;

import { Outlet } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

// TODO: Adjust padding and background as needed for shadcn
const Layout = () => {
  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <main className="flex flex-col flex-1 overflow-auto">
        <div className="sticky top-0 z-30 bg-background-header border-b border-border">
          <Header />
        </div>
        <div className="p-6 flex-1">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default Layout;

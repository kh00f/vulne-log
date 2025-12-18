import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Header from "@/components/layout/Header";
import ReportSubmitForm from "@/components/reports/ReportSubmitForm";
import ReportsList from "@/components/reports/ReportsList";
import { FileText, ListChecks } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth");
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleReportSubmitted = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 py-8">
        <Tabs defaultValue="reports" className="space-y-6">
          <TabsList className="bg-secondary">
            <TabsTrigger value="reports" className="gap-2">
              <ListChecks className="w-4 h-4" />
              All Reports
            </TabsTrigger>
            <TabsTrigger value="submit" className="gap-2">
              <FileText className="w-4 h-4" />
              Submit Report
            </TabsTrigger>
          </TabsList>

          <TabsContent value="reports" key={refreshKey}>
            <ReportsList />
          </TabsContent>

          <TabsContent value="submit">
            <ReportSubmitForm onSuccess={handleReportSubmitted} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;

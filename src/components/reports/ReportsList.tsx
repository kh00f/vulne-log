import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle, Clock, FileText, XCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";

interface Report {
  id: string;
  title: string;
  severity: string;
  status: string;
  created_at: string;
  cve: string | null;
  created_by: string;
  created_by_profile?: {
    name: string;
    email: string;
  };
}

const ReportsList = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const { data, error } = await supabase
        .from("reports")
        .select(`
          *,
          created_by_profile:profiles!created_by (name, email)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setReports(data || []);
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    const colors: Record<string, string> = {
      critical: "bg-severity-critical",
      high: "bg-severity-high",
      medium: "bg-severity-medium",
      low: "bg-severity-low",
      info: "bg-severity-info",
    };
    return colors[severity] || "bg-muted";
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "valid":
        return <CheckCircle className="w-4 h-4 text-success" />;
      case "invalid":
        return <XCircle className="w-4 h-4 text-destructive" />;
      case "needs_info":
        return <AlertCircle className="w-4 h-4 text-warning" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  if (loading) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="pt-6">
          <p className="text-center text-muted-foreground">Loading reports...</p>
        </CardContent>
      </Card>
    );
  }

  if (reports.length === 0) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No reports found. Submit your first vulnerability report.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {reports.map((report) => (
        <Card
          key={report.id}
          className="border-border bg-card hover:border-primary/50 transition-colors cursor-pointer"
          onClick={() => navigate(`/report/${report.id}`)}
        >
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <CardTitle className="text-lg flex items-center gap-2">
                  {getStatusIcon(report.status)}
                  <span className="truncate">{report.title}</span>
                </CardTitle>
                <CardDescription className="mt-1">
                  Submitted by {report.created_by_profile?.name || "Unknown"} •{" "}
                  {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 items-end">
                <Badge className={`${getSeverityColor(report.severity)} border-0`}>
                  {report.severity.toUpperCase()}
                </Badge>
                <Badge variant="outline" className="border-border">
                  {report.status.replace("_", " ").toUpperCase()}
                </Badge>
              </div>
            </div>
          </CardHeader>
          {report.cve && (
            <CardContent>
              <p className="text-sm text-muted-foreground">CVE: {report.cve}</p>
            </CardContent>
          )}
        </Card>
      ))}
    </div>
  );
};

export default ReportsList;

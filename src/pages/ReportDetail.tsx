import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CheckCircle, XCircle, AlertCircle, Download, Mail } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Input } from "@/components/ui/input";

interface Report {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  cve: string | null;
  assets: string | null;
  created_at: string;
  updated_at: string;
  reviewer_notes: string | null;
  created_by: string;
  reviewed_by: string | null;
  created_by_profile?: {
    name: string;
    email: string;
  };
}

const ReportDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewDecision, setReviewDecision] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (id) fetchReport();
  }, [id]);

  const fetchReport = async () => {
    try {
      const { data, error } = await supabase
        .from("reports")
        .select(`
          *,
          created_by_profile:profiles!created_by (name, email)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      setReport(data);
      setReviewNotes(data.reviewer_notes || "");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async () => {
    if (!reviewDecision) {
      toast({
        title: "Error",
        description: "Please select a review decision",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("reports")
        .update({
          status: reviewDecision as any,
          reviewed_by: user.id,
          reviewer_notes: reviewNotes,
        })
        .eq("id", id);

      if (error) throw error;

      toast({
        title: "Review Submitted",
        description: "Report has been reviewed successfully",
      });

      fetchReport();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleSendToClient = async () => {
    if (!clientEmail) {
      toast({
        title: "Error",
        description: "Please enter client email",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const { error } = await supabase
        .from("client_deliveries")
        .insert({
          report_id: id!,
          client_email: clientEmail,
          method: "email",
        });

      if (error) throw error;

      const { error: updateError } = await supabase
        .from("reports")
        .update({ status: "sent_to_client" })
        .eq("id", id);

      if (updateError) throw updateError;

      toast({
        title: "Report Sent",
        description: `Client report sent to ${clientEmail}`,
      });

      fetchReport();
      setClientEmail("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-muted-foreground">Loading report...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Reports
        </Button>

        <Card className="border-border bg-card">
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <CardTitle className="text-2xl mb-2">{report.title}</CardTitle>
                <CardDescription>
                  Submitted by {report.created_by_profile?.name} •{" "}
                  {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2">
                <Badge className={`${getSeverityColor(report.severity)} border-0`}>
                  {report.severity.toUpperCase()}
                </Badge>
                <Badge variant="outline" className="border-border">
                  {report.status.replace("_", " ").toUpperCase()}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold mb-2">Description</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.description}</p>
            </div>

            {report.cve && (
              <div>
                <h3 className="text-sm font-semibold mb-2">CVE ID</h3>
                <p className="text-sm text-muted-foreground">{report.cve}</p>
              </div>
            )}

            {report.assets && (
              <div>
                <h3 className="text-sm font-semibold mb-2">Affected Assets</h3>
                <p className="text-sm text-muted-foreground">{report.assets}</p>
              </div>
            )}

            {report.reviewer_notes && (
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-semibold mb-2">Reviewer Notes</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.reviewer_notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {report.status !== "sent_to_client" && (
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle>Review Report</CardTitle>
              <CardDescription>Assess the vulnerability and provide feedback</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="decision">Review Decision</Label>
                <Select value={reviewDecision} onValueChange={setReviewDecision}>
                  <SelectTrigger className="bg-secondary border-border">
                    <SelectValue placeholder="Select decision" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="valid">
                      <span className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-success" />
                        Valid
                      </span>
                    </SelectItem>
                    <SelectItem value="invalid">
                      <span className="flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-destructive" />
                        Invalid
                      </span>
                    </SelectItem>
                    <SelectItem value="needs_info">
                      <span className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-warning" />
                        Needs More Info
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Review Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Internal notes about this report..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={4}
                  className="bg-secondary border-border"
                />
              </div>

              <Button
                onClick={handleReview}
                disabled={processing}
                className="w-full"
              >
                {processing ? "Processing..." : "Submit Review"}
              </Button>
            </CardContent>
          </Card>
        )}

        {report.status === "valid" && (
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary" />
                Send to Client
              </CardTitle>
              <CardDescription>
                Generate and send sanitized report to client
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="clientEmail">Client Email</Label>
                <Input
                  id="clientEmail"
                  type="email"
                  placeholder="client@example.com"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="bg-secondary border-border"
                />
              </div>

              <Button
                onClick={handleSendToClient}
                disabled={processing}
                className="w-full"
              >
                {processing ? "Sending..." : "Send Report to Client"}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ReportDetail;

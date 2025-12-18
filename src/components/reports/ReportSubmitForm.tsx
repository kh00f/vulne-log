import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Upload, FileText } from "lucide-react";

const ReportSubmitForm = ({ onSuccess }: { onSuccess?: () => void }) => {
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<string>("");
  const [cve, setCve] = useState("");
  const [assets, setAssets] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create report
      const { data: report, error: reportError } = await supabase
        .from("reports")
        .insert([{
          title,
          description,
          severity: severity as any,
          cve: cve || null,
          assets: assets || null,
          created_by: user.id,
        }])
        .select()
        .single();

      if (reportError) throw reportError;

      // Upload files if any
      if (files && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const fileExt = file.name.split(".").pop();
          const fileName = `${report.id}/${Date.now()}_${i}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("report-attachments")
            .upload(fileName, file);

          if (uploadError) throw uploadError;

          // Create attachment record
          const { error: attachmentError } = await supabase
            .from("attachments")
            .insert({
              report_id: report.id,
              filename: file.name,
              filepath: fileName,
              file_size: file.size,
              mime_type: file.type,
              checksum: "pending",
              virus_scan_status: "pending",
            });

          if (attachmentError) throw attachmentError;
        }
      }

      toast({
        title: "Report Submitted",
        description: "Your vulnerability report has been created successfully",
      });

      // Reset form
      setTitle("");
      setDescription("");
      setSeverity("");
      setCve("");
      setAssets("");
      setFiles(null);
      (e.target as HTMLFormElement).reset();

      onSuccess?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" />
          Submit Vulnerability Report
        </CardTitle>
        <CardDescription>
          Document security findings with detailed information and evidence
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="Brief description of the vulnerability"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="bg-secondary border-border"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="severity">Severity *</Label>
            <Select value={severity} onValueChange={setSeverity} required>
              <SelectTrigger className="bg-secondary border-border">
                <SelectValue placeholder="Select severity level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-severity-critical"></span>
                    Critical
                  </span>
                </SelectItem>
                <SelectItem value="high">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-severity-high"></span>
                    High
                  </span>
                </SelectItem>
                <SelectItem value="medium">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-severity-medium"></span>
                    Medium
                  </span>
                </SelectItem>
                <SelectItem value="low">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-severity-low"></span>
                    Low
                  </span>
                </SelectItem>
                <SelectItem value="info">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-severity-info"></span>
                    Info
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              placeholder="Detailed description of the vulnerability, steps to reproduce, and potential impact"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={6}
              className="bg-secondary border-border"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cve">CVE ID</Label>
              <Input
                id="cve"
                placeholder="CVE-2024-XXXXX"
                value={cve}
                onChange={(e) => setCve(e.target.value)}
                className="bg-secondary border-border"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="assets">Affected Assets</Label>
              <Input
                id="assets"
                placeholder="e.g., web-app.example.com"
                value={assets}
                onChange={(e) => setAssets(e.target.value)}
                className="bg-secondary border-border"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="files">Attachments</Label>
            <div className="flex items-center gap-2">
              <Input
                id="files"
                type="file"
                multiple
                onChange={(e) => setFiles(e.target.files)}
                className="bg-secondary border-border"
              />
              <Upload className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              Upload screenshots, POC code, or other evidence (max 10MB per file)
            </p>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={loading}
          >
            {loading ? "Submitting..." : "Submit Report"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default ReportSubmitForm;

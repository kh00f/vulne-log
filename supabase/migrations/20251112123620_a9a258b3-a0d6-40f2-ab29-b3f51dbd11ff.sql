-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create profiles table for extended user information
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Create enum for report status
CREATE TYPE report_status AS ENUM ('pending', 'in_review', 'valid', 'invalid', 'needs_info', 'sent_to_client');

-- Create enum for severity levels
CREATE TYPE severity_level AS ENUM ('critical', 'high', 'medium', 'low', 'info');

-- Create reports table
CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity severity_level NOT NULL,
  cve TEXT,
  assets TEXT,
  status report_status NOT NULL DEFAULT 'pending',
  created_by UUID NOT NULL,
  reviewed_by UUID,
  reviewer_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT fk_created_by FOREIGN KEY (created_by) REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES public.profiles(user_id) ON DELETE SET NULL
);

-- Create enum for virus scan status
CREATE TYPE scan_status AS ENUM ('pending', 'clean', 'infected', 'error');

-- Create attachments table
CREATE TABLE public.attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID NOT NULL,
  filename TEXT NOT NULL,
  filepath TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  mime_type TEXT NOT NULL,
  checksum TEXT NOT NULL,
  virus_scan_status scan_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT fk_report FOREIGN KEY (report_id) REFERENCES public.reports(id) ON DELETE CASCADE
);

-- Create audit_logs table
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  performed_by UUID NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  details JSONB,
  CONSTRAINT fk_performed_by FOREIGN KEY (performed_by) REFERENCES public.profiles(user_id) ON DELETE CASCADE
);

-- Create enum for delivery method
CREATE TYPE delivery_method AS ENUM ('email', 'secure_link');

-- Create client_deliveries table
CREATE TABLE public.client_deliveries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID NOT NULL,
  client_email TEXT NOT NULL,
  method delivery_method NOT NULL,
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ack_at TIMESTAMP WITH TIME ZONE,
  secure_token TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT fk_report_delivery FOREIGN KEY (report_id) REFERENCES public.reports(id) ON DELETE CASCADE
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_deliveries ENABLE ROW LEVEL SECURITY;

-- Profiles policies (users can view all profiles, manage their own)
CREATE POLICY "Users can view all profiles"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id);

-- Reports policies (authenticated users can view and create)
CREATE POLICY "Authenticated users can view all reports"
  ON public.reports FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create reports"
  ON public.reports FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Authenticated users can update reports"
  ON public.reports FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Attachments policies
CREATE POLICY "Authenticated users can view attachments"
  ON public.attachments FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create attachments"
  ON public.attachments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Audit logs policies (read-only for all authenticated users)
CREATE POLICY "Authenticated users can view audit logs"
  ON public.audit_logs FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "System can insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Client deliveries policies
CREATE POLICY "Authenticated users can view deliveries"
  ON public.client_deliveries FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create deliveries"
  ON public.client_deliveries FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Create indexes for performance
CREATE INDEX idx_reports_created_by ON public.reports(created_by);
CREATE INDEX idx_reports_status ON public.reports(status);
CREATE INDEX idx_reports_severity ON public.reports(severity);
CREATE INDEX idx_attachments_report_id ON public.attachments(report_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_timestamp ON public.audit_logs(timestamp DESC);

-- Create function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for reports table
CREATE TRIGGER update_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to create audit log entry
CREATE OR REPLACE FUNCTION public.create_audit_log()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.audit_logs (entity_type, entity_id, action, performed_by, details)
  VALUES (
    TG_TABLE_NAME,
    NEW.id,
    TG_OP,
    auth.uid(),
    row_to_json(NEW)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers for audit logging
CREATE TRIGGER audit_reports_insert
  AFTER INSERT ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log();

CREATE TRIGGER audit_reports_update
  AFTER UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.create_audit_log();
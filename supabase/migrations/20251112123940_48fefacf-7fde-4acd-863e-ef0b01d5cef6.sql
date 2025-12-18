-- Create storage bucket for report attachments
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-attachments',
  'report-attachments',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf', 'text/plain', 'application/zip', 'application/x-zip-compressed']
);

-- Storage policies for attachments
CREATE POLICY "Authenticated users can upload attachments"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'report-attachments' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated users can view attachments"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'report-attachments' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated users can update their attachments"
  ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'report-attachments' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated users can delete their attachments"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'report-attachments' AND
    auth.uid() IS NOT NULL
  );
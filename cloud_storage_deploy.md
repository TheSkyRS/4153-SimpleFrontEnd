npm install
npm run build


gcloud config set project cloud-computing-478420

gcloud storage buckets create gs://cloud-computing-478420-frontend \
  --location=us-central1 \
  --uniform-bucket-level-access

gcloud storage buckets update gs://cloud-computing-478420-frontend \
  --web-main-page-suffix=index.html

gcloud storage cp -r dist/* gs://cloud-computing-478420-frontend

# public access
gcloud storage buckets add-iam-policy-binding gs://cloud-computing-478420-frontend \
  --member=allUsers \
  --role=roles/storage.objectViewer

# for update code
npm run build
# clear
gcloud storage rm -r "gs://cloud-computing-478420-frontend/**"
# upload
gcloud storage cp -r dist/* gs://cloud-computing-478420-frontend

# Cloud Storage FrontEnd URL:
https://storage.googleapis.com/cloud-computing-478420-frontend/index.html

#!/usr/bin/env bash
# Map api.ora.app to the production Cloud Run service and print the DNS
# records the registrar needs. Read-only except for the Cloud Run domain
# mapping itself — DNS changes are done by the domain owner.
#
# Prereqs (all billing-gated):
#   1. Billing enabled on the project.
#   2. ora-auth-service deployed and healthy on Cloud Run.
#   3. Domain ownership verified for ora.app in Search Console / Cloud Domains
#      under the same Google account (or the account gets invited as a
#      verified owner).
#
# Usage:  GCP_PROJECT_ID=ora-app-d8112 ./scripts/wire_api_domain_mapping.sh
set -euo pipefail

PROJECT="${GCP_PROJECT_ID:-ora-app-d8112}"
REGION="${GCP_REGION:-us-central1}"
SERVICE="${PRODUCTION_CLOUD_RUN_SERVICE:-ora-auth-service}"
DOMAIN="${PRODUCTION_API_DOMAIN:-api.ora.app}"

if ! command -v gcloud >/dev/null 2>&1; then
  echo "ERROR: gcloud not found" >&2
  exit 2
fi

echo "== domain mapping project=$PROJECT region=$REGION service=$SERVICE domain=$DOMAIN =="

# api.ora.app currently resolves to Vercel A-records (216.150.16.x) which
# serve DEPLOYMENT_NOT_FOUND. Do NOT change registrar DNS until the mapping
# below exists and returns a cert — the old records must be REPLACED, not
# added to.
gcloud run domain-mappings create \
  --project="$PROJECT" \
  --region="$REGION" \
  --service="$SERVICE" \
  --domain="$DOMAIN"

echo
echo "== DNS records to set at the registrar (replace the Vercel A records) =="
gcloud run domain-mappings describe \
  --project="$PROJECT" \
  --region="$REGION" \
  --domain="$DOMAIN" \
  --format='yaml(status.resourceRecords)'

echo
echo "Verify after DNS propagates:"
echo "  curl -sS https://$DOMAIN/healthz   # expect {\"ok\":true,...}"

#!/usr/bin/env bash
set -euo pipefail

# Post-deploy smoke test for LLM Cost Optimizer (Meterline).
# Usage:
#   ./scripts/smoke.sh https://your-app.vercel.app
#   SMOKE_TEST_EMAIL=you@yourdomain.com ./scripts/smoke.sh https://your-app.vercel.app

BASE_URL="${1:-${NEXT_PUBLIC_SITE_URL:-http://127.0.0.1:3000}}"
BASE_URL="${BASE_URL%/}"
TEST_EMAIL="${SMOKE_TEST_EMAIL:-}"

pass() { printf "[PASS] %s\n" "$1"; }
warn() { printf "[WARN] %s\n" "$1"; }
fail() { printf "[FAIL] %s\n" "$1" >&2; exit 1; }

extract_json_string() {
  local json="$1"
  local key="$2"
  printf "%s" "$json" | sed -n "s/.*\"${key}\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -n 1
}

echo "Running smoke checks against ${BASE_URL} ..."

# 1. Home page
home_status=$(curl -sS --max-time 15 -o /tmp/smoke_home.html -w "%{http_code}" "${BASE_URL}/")
[ "$home_status" = "200" ] || fail "GET / returned HTTP ${home_status}"
grep -q "LLM Cost Optimizer" /tmp/smoke_home.html || fail "GET / missing expected heading"
pass "GET / -> 200"

# 2. Methodology reference pages
pricing_status=$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" "${BASE_URL}/pricing-sources")
[ "$pricing_status" = "200" ] || fail "GET /pricing-sources returned HTTP ${pricing_status}"
pass "GET /pricing-sources -> 200"

tiers_status=$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" "${BASE_URL}/model-tiers")
[ "$tiers_status" = "200" ] || fail "GET /model-tiers returned HTTP ${tiers_status}"
pass "GET /model-tiers -> 200"

# 3. Plain-English intake API (200 with ok:true or structured fallback when AI_DISABLED/capped)
intake_res=$(curl -sS --max-time 15 -w "\n%{http_code}" -X POST "${BASE_URL}/api/intake" \
  -H "Content-Type: application/json" \
  -d '{"description":"2M chat requests/month on OpenAI GPT-6.3 Astra, 1500 input tokens, 400 output tokens"}')
intake_status=$(printf "%s" "$intake_res" | tail -n 1)
intake_body=$(printf "%s" "$intake_res" | sed '$d')
if [ "$intake_status" = "200" ]; then
  if printf "%s" "$intake_body" | grep -q '"ok":true'; then
    pass "POST /api/intake -> 200 (ok:true)"
  elif printf "%s" "$intake_body" | grep -q '"ok":false'; then
    intake_code=$(extract_json_string "$intake_body" "code")
    warn "POST /api/intake -> 200 fallback (code=${intake_code:-unknown}); verify LLM_API_KEY / AI_DISABLED if AI intake is expected"
  else
    fail "POST /api/intake returned unexpected body: ${intake_body}"
  fi
elif [ "$intake_status" = "429" ]; then
  warn "POST /api/intake -> 429 (rate-limited at 5/hr per IP)"
else
  fail "POST /api/intake returned HTTP ${intake_status}: ${intake_body}"
fi

# 4. Report creation API (server-side deterministic engine + Supabase write)
report_payload='{
  "lines": [
    {
      "label": "Smoke Test Line",
      "provider": "openai",
      "model": "gpt-6.3-astra",
      "requestsPerMonth": 1000000,
      "avgInputTokens": 2000,
      "avgOutputTokens": 500,
      "taskType": "chat",
      "qualityRequirement": "good enough is fine",
      "repeatedPrefixShare": 0.5,
      "batchableShare": 0.2
    }
  ]
}'
report_res=$(curl -sS --max-time 15 -w "\n%{http_code}" -X POST "${BASE_URL}/api/reports" \
  -H "Content-Type: application/json" \
  -d "$report_payload")
report_status=$(printf "%s" "$report_res" | tail -n 1)
report_body=$(printf "%s" "$report_res" | sed '$d')
[ "$report_status" = "201" ] || fail "POST /api/reports returned HTTP ${report_status}: ${report_body}"

slug=$(extract_json_string "$report_body" "slug")
[ -n "$slug" ] || fail "POST /api/reports missing slug in response: ${report_body}"
pass "POST /api/reports -> 201 (slug=${slug})"

# 5. Shareable report page
page_status=$(curl -sS --max-time 15 -o /tmp/smoke_report.html -w "%{http_code}" "${BASE_URL}/r/${slug}")
[ "$page_status" = "200" ] || fail "GET /r/${slug} returned HTTP ${page_status}"
grep -q "$slug" /tmp/smoke_report.html || fail "GET /r/${slug} HTML did not contain slug ${slug}"
pass "GET /r/${slug} -> 200"

# 6. Check OG image metadata presence (advisory until OG image route is added)
og_url=$(sed -n 's/.*property="og:image"[^>]*content="\([^"]*\)".*/\1/p' /tmp/smoke_report.html | head -n 1)
if [ -n "$og_url" ]; then
  og_status=$(curl -sS --max-time 15 -o /dev/null -w "%{http_code}" "$og_url")
  [ "$og_status" = "200" ] || fail "OG image ${og_url} returned HTTP ${og_status}"
  pass "OG image ${og_url} -> 200"
else
  warn "No og:image meta tag found on /r/${slug} (expected until an OpenGraph image route is added)"
fi

# 7. Report not-found check (streaming Suspense under PPR may flush 200 headers before rendering not-found boundary)
not_found_status=$(curl -sS --max-time 15 -o /tmp/smoke_404.html -w "%{http_code}" "${BASE_URL}/r/notfound00")
if [ "$not_found_status" = "404" ]; then
  pass "GET /r/notfound00 -> 404"
elif [ "$not_found_status" = "200" ] && grep -qiE "Report not found|find that report" /tmp/smoke_404.html; then
  pass "GET /r/notfound00 -> streamed not-found boundary (HTTP 200 + not-found UI)"
else
  fail "GET /r/notfound00 returned HTTP ${not_found_status} without not-found UI"
fi

# 8. Optional Lead + Resend email flow (pass SMOKE_TEST_EMAIL to avoid polluting leads / bouncing)
if [ -n "$TEST_EMAIL" ]; then
  lead_payload=$(printf '{"reportSlug":"%s","email":"%s","company":"Meterline Smoke Test","role":"cto_vp","spendBand":"1k_10k","website":""}' "$slug" "$TEST_EMAIL")
  lead_res=$(curl -sS --max-time 15 -w "\n%{http_code}" -X POST "${BASE_URL}/api/leads" \
    -H "Content-Type: application/json" \
    -d "$lead_payload")
  lead_status=$(printf "%s" "$lead_res" | tail -n 1)
  lead_body=$(printf "%s" "$lead_res" | sed '$d')
  if [ "$lead_status" = "201" ] || [ "$lead_status" = "200" ]; then
    if printf "%s" "$lead_body" | grep -q '"emailSent":true'; then
      pass "POST /api/leads -> ${lead_status} (lead saved + emailSent:true to ${TEST_EMAIL})"
    else
      warn "POST /api/leads -> ${lead_status} (lead saved, but emailSent:false; check RESEND_API_KEY / RESEND_FROM_EMAIL)"
    fi
  else
    fail "POST /api/leads returned HTTP ${lead_status}: ${lead_body}"
  fi
else
  warn "Skipping POST /api/leads (set SMOKE_TEST_EMAIL=you@yourdomain.com to test lead DB write + Resend email)"
fi

rm -f /tmp/smoke_home.html /tmp/smoke_report.html /tmp/smoke_404.html
echo "Smoke suite finished for ${BASE_URL}."

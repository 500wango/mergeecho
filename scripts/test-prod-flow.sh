#!/bin/bash
# Simple test script for production flow after deploy
# Run on VPS after tunnel is up and app running

PUBLIC_URL=${1:-"https://your-tunnel.trycloudflare.com"}

echo "Testing production flow with public URL: $PUBLIC_URL"

echo "1. Testing health (basic page)..."
curl -s -o /dev/null -w "%{http_code}" "$PUBLIC_URL/" 

echo ""
echo "2. Testing Inngest endpoint (should return 200 or method info)..."
curl -s -o /dev/null -w "%{http_code}" "$PUBLIC_URL/api/inngest"

echo ""
echo "3. Testing GitHub webhook endpoint (POST test)..."
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"zen":"Testing","hook_id":123}' \
  -o /dev/null -w "%{http_code}" \
  "$PUBLIC_URL/api/webhook/github"

echo ""
echo "4. Testing Stripe webhook (basic)..."
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"id":"evt_test","type":"ping"}' \
  -o /dev/null -w "%{http_code}" \
  "$PUBLIC_URL/api/stripe/webhook"

echo ""
echo "5. Check public changelog example (should 404 or show page)..."
curl -s -o /dev/null -w "%{http_code}" "$PUBLIC_URL/changelog/test-slug"

echo ""
echo "Test complete. Check logs on VPS for errors."
echo "To simulate a real event, use Inngest dashboard or compensation scan."
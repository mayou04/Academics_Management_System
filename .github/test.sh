#!/bin/sh
set -e
set -x

echo "Running frontend health check..."
html=$(curl -s https://www.binarytrees.dev)
echo "$html" | grep -q '<html' || { echo "Frontend did not return HTML"; exit 1; }
echo "Frontend health check passed."

echo "Running backend health check..."
json=$(curl -s https://www.binarytrees.dev/api/health)
echo "$json" | grep -q '"success":true' || { echo "Backend health check failed"; exit 1; }
echo "Backend health check passed."

echo "All health checks passed."

#!/bin/sh

# Check frontend returns HTML
html=$(curl -s https://www.binarytrees.dev)
echo "$html" | grep -q '<html' || { echo "Frontend did not return HTML"; exit 1; }

# Check backend health endpoint returns valid JSON
json=$(curl -s https://www.binarytrees.dev/api/health)
echo "$json" | grep -q '"success":true' || { echo "Backend health check failed"; exit 1; }

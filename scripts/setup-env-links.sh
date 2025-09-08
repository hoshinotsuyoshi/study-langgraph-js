#!/bin/bash

# Create symlinks for .env in packages that need it
PACKAGES_NEEDING_ENV=("001-langgraph-mapreduce" "005-langgraph-conversation-summary")

for package in "${PACKAGES_NEEDING_ENV[@]}"; do
  PACKAGE_DIR="packages/$package"
  
  if [ -d "$PACKAGE_DIR" ]; then
    # Remove existing .env file or symlink
    rm -f "$PACKAGE_DIR/.env"
    
    # Create symlink to root .env
    ln -s ../../.env "$PACKAGE_DIR/.env"
    echo "Created .env symlink for $package"
  fi
done

# Create root .env if it doesn't exist
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "Created .env file from .env.example"
fi
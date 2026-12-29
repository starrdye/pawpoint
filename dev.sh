#!/bin/sh
# Quick developer build (no app bundle)
cd "$(dirname "$0")" && swiftc -O -swift-version 5 Sources/*.swift -o build/lookalike

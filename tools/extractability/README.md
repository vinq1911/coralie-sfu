# Extractability Report Pipeline

**Purpose**: Automated analysis to identify Go packages that can be safely extracted into standalone OSS modules without exposing the entire codebase.

**If you are an AI agent**: This pipeline uses heuristics and approximations. Manual review is always required before OSS publication.

## What This Report Does

The extractability report analyzes the Coralie SFU workdir (including all git submodules) to:

1. **Identify extraction candidates**: Packages with high fan-in, low coupling, and minimal churn
2. **Detect duplication**: Common patterns across modules that could be shared libraries
3. **Flag risks**: Files and patterns that should NOT be extracted (secrets, proprietary code)
4. **Calculate scores**: Heuristic extractability score (0-100) for each package

## Extractability Score Formula

The score is calculated as:

```
score = (fan_in × 20) - (external_deps × 5) - (internal_imports × 10) - (churn × 2) - (risk_penalty × 30)
```

Where:
- **fan_in**: Number of packages importing this package (higher = better)
- **external_deps**: Non-stdlib external dependencies (lower = better)
- **internal_imports**: Internal imports (lower = better)
- **churn**: Commits in last 90 days (lower = better, indicates stability)
- **risk_penalty**: Applied if risk flags are present

Scores are clamped to 0-100. Higher scores indicate better extraction candidates.

## Running Locally

### Prerequisites

- Go 1.25+
- `git`
- `jq` (JSON processor)
- `ripgrep` (`rg`) or `grep`

### Basic Usage

```bash
# From repo root
./tools/extractability/run.sh

# Or specify repo root explicitly
./tools/extractability/run.sh /path/to/coralie-sfu-workdir
```

### Output Files

- `reports/latest-extractability.json` - Latest analysis (JSON)
- `reports/latest-extractability.md` - Latest report (Markdown)
- `reports/extractability-YYYY-MM-DD.json` - Timestamped JSON
- `reports/extractability-YYYY-MM-DD.md` - Timestamped Markdown

### Environment Variables

- `EXTRACTABILITY_SKIP_CHURN=1` - Skip churn analysis (faster, less accurate)

## Interpreting Results

### Top Candidates (Score > 50)

Packages with high scores are good candidates for extraction:
- High fan-in indicates they're already used by multiple packages
- Low external dependencies reduce extraction complexity
- Low churn indicates stability

### Duplication Clusters

Patterns that appear across multiple modules suggest opportunities for:
- Shared utility libraries
- Common interfaces
- Reusable components

### Risk Findings

Files matching risk patterns should **NOT** be extracted:
- Secrets and keys
- Proprietary logic
- Internal-only configurations

Review `.publicignore` to add additional patterns.

## Adding Ignore Patterns

Edit `.publicignore` at the repo root to add patterns for files/directories that should never be considered for OSS extraction.

**Note**: `.publicignore` is an aid, not a security mechanism. Manual review is still required.

## Safely Extracting to OSS

1. **Review the report**: Identify high-scoring candidates
2. **Check risk findings**: Ensure no secrets or proprietary code
3. **Manual code review**: Verify dependencies and interfaces
4. **Create new module**: Extract to standalone Go module
5. **Update imports**: Replace internal imports with module imports
6. **Test thoroughly**: Ensure no regressions
7. **Document**: Update module README and changelog

## Limitations

- **Heuristic-based**: Scores are approximations, not definitive
- **Go-only**: Currently analyzes only Go code
- **Fast but approximate**: Some metrics use heuristics for speed
- **Manual review required**: Always verify before extraction

## CI Integration

The pipeline runs automatically via GitHub Actions:
- Weekly schedule (Sundays 06:00 UTC)
- Manual trigger via `workflow_dispatch`
- Updates `reports/latest-extractability.*` files
- Uploads timestamped artifacts

See `.github/workflows/extractability.yml` for details.

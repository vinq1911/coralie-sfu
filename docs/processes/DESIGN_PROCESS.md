# Design Process

## Workflow

```
1. Requirements  -->  2. Design Doc  -->  3. Review  -->  4. Implementation
```

## Steps

### 1. Requirements Gathering

- Create `docs/design/features/<feature>/REQUIREMENTS.md` from template
- Define problem, constraints, success criteria
- Identify affected services (edgegate, polycore, edgerelay, edgepop, streamcaster, roomdirectory)

### 2. Design Document

- Create `DESIGN.md` using template
- Include Mermaid diagrams for cross-service flows
- Define gRPC/HTTP API contracts
- Check against system invariants (`docs/invariants.md`)

### 3. Security Review (if applicable)

- Create `security/THREAT_ANALYSIS.md` for:
  - New external interfaces
  - Auth flow changes
  - Network boundary changes

### 4. Design Review

- Reviewers check against `docs/review-checklist.md`
- Verify control plane compliance (`docs/control-plane/service-compliance-checklist.md`)
- Confirm backward compatibility or migration plan

### 5. Approval

- Design doc merged to `docs/design/features/`
- Implementation task created in `task/active/`

## Checklist

- [ ] Requirements documented
- [ ] Affected services identified
- [ ] API contracts defined
- [ ] Diagrams created (Mermaid)
- [ ] Invariants checked
- [ ] Security review (if needed)
- [ ] Control plane compliance verified

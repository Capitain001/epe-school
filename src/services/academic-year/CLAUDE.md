# Academic year service

Owns school-scoped academic year records.

## Current capabilities

- Read all academic years for the active school.
- Create an academic year with a validated date range.
- Set exactly one existing school year as current.

All client access goes through `actions/`. The school scope comes from
`authAccess`; it is never accepted from the input.

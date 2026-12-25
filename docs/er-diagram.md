# ClientSphere Entity-Relationship Diagram

Core relational model supporting many-to-many Contact-to-Company roles, collaborating Opportunity Teams, deduplication keys, and auditability.

```mermaid
erDiagram
    TENANT ||--o{ USER : has
    TENANT ||--o{ LEAD : owns
    TENANT ||--o{ CONTACT : owns
    TENANT ||--o{ COMPANY : owns
    TENANT ||--o{ OPPORTUNITY : owns

    CONTACT }o--o{ COMPANY : "affiliated_via (role, is_primary)"
    COMPANY ||--o{ OPPORTUNITY : has
    USER ||--o{ OPPORTUNITY : owns
    OPPORTUNITY }o--o{ USER : "collaborates_via (OpportunityTeam)"
    OPPORTUNITY ||--o{ ACTIVITY : logs
    CONTACT ||--o{ ACTIVITY : participates
    LEAD ||--o{ ACTIVITY : tracks
    USER ||--o{ AUDIT_LOG : records

    CONTACT {
        uuid id PK
        uuid tenant_id FK
        string full_name
        string email
        string phone
        string dedup_key
    }

    COMPANY {
        uuid id PK
        uuid tenant_id FK
        string name
        string domain
        string industry
        string arr_tier
    }

    OPPORTUNITY {
        uuid id PK
        uuid tenant_id FK
        uuid company_id FK
        uuid owner_id FK
        string title
        string stage
        decimal amount
        int probability
        date close_date
    }
```

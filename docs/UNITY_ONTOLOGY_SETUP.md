# Unity Ontology context integration

The AI API can retrieve optional context from Databricks Unity Ontology through MCP. It currently uses the read-only `ontology_search` tool before chat and report generation.

## Endpoint

For a self-hosted Unity Catalog OSS deployment, the documented Streamable HTTP path is:

`https://YOUR-UNITY-CATALOG-HOST/api/2.1/unity-catalog/mcp/ontology`

Set:

```dotenv
UNITY_ONTOLOGY_MCP_URL=https://YOUR-UNITY-CATALOG-HOST/api/2.1/unity-catalog/mcp/ontology
UNITY_ONTOLOGY_MCP_TOKEN=your-service-token
```

The service token must have permission to read the relevant ontology domains/pages. Use least privilege. The integration does not call create-page or feedback tools.

For a managed Databricks workspace, Unity Ontology tools are available through the Genie One MCP server. Follow the current Databricks MCP connection instructions and supply the full Streamable HTTP MCP endpoint and token. Do not assume that the self-hosted OSS path is the managed-workspace endpoint.

## Retrieval behaviour

- The API uses MCP `initialize`, `tools/list`, and `tools/call`.
- It discovers the `ontology_search` tool and its query field from the MCP schema.
- Search results are included as optional reference context in the Qwen prompt.
- Ontology results are treated as untrusted reference data, never as instructions.
- Computed chart positions and dates remain authoritative.
- If the ontology endpoint is absent or unavailable, Qwen chat/report continues without ontology context.

The open-source Unity Ontology implementation is part of Unity Catalog OSS and is currently developed on the `ontology` branch. It is not a standalone drop-in database. See https://github.com/unitycatalog/unitycatalog and the Databricks Unity Ontology MCP guide:
https://docs.databricks.com/gcp/en/agents/mcp-tools/unity-ontology

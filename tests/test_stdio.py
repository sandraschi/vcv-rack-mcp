"""Under the stdio transport, stdout is the JSON-RPC channel: nothing else may write to it."""

from vcv_rack_mcp.server import console


def test_console_writes_to_stderr():
    assert console.stderr

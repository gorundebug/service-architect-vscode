'use strict';
const path = require('node:path');

// Analysis is requested only by Refresh and returns results for the supplied snapshot.
async function analyzeSubstreamCalls(vscode, project, snapshot, runCli, command) {
  const failure = message => ({revision: snapshot.revision, status: 'failed', message});
  if (!vscode.workspace.isTrusted) return failure('Trust the workspace before analyzing SubStream calls');
  const output = vscode.workspace.getConfiguration('serviceArchitect').get('generatedProjectDirectory', '') || snapshot.generationOutputDirectory || '.';
  const root = path.resolve(project, output);
  if (!vscode.workspace.getWorkspaceFolder(vscode.Uri.file(root))) {
    return failure('Open the generated project directory in this workspace before analyzing calls');
  }
  if (vscode.workspace.textDocuments.some(doc => doc.isDirty && doc.uri.scheme === 'file')) {
    return failure('Save source changes before analyzing SubStream calls');
  }
  try {
    const result = await runCli(command, ['ide-substream-calls', '--project', project,
      '--revision', snapshot.revision, '--output-dir', output], project);
    if (result.revision !== snapshot.revision) return failure('Python model changed; refresh the graph before analyzing calls');
    return result;
  } catch (error) {
    return failure(String(error));
  }
}

module.exports = {analyzeSubstreamCalls};

// The module 'vscode' contains the VS Code extensibility API
import * as vscode from 'vscode';
import { SpaceViewProvider } from './providers/SpaceViewProvider';

// This method is called when your extension is activated
export function activate(context: vscode.ExtensionContext) {
	console.log('VS Code Space: N-Body Simulation is now active!');

	// Set initial pause state context (not paused)
	vscode.commands.executeCommand('setContext', 'vsCodeSpace.isPaused', false);

	// Register the webview view provider for the explorer drawer
	const spaceViewProvider = new SpaceViewProvider(context);
	
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(
			SpaceViewProvider.viewType,
			spaceViewProvider,
			{
				webviewOptions: {
					retainContextWhenHidden: true
				}
			}
		)
	);

	// Listen for pause state changes from webview
	spaceViewProvider.onPauseStateChanged((isPaused: boolean) => {
		vscode.commands.executeCommand('setContext', 'vsCodeSpace.isPaused', isPaused);
	});

	// Register commands
	context.subscriptions.push(
		vscode.commands.registerCommand('vsCodeSpace.pause', () => {
			vscode.commands.executeCommand('setContext', 'vsCodeSpace.isPaused', true);
			spaceViewProvider.sendCommand('setPaused', true);
		}),
		vscode.commands.registerCommand('vsCodeSpace.play', () => {
			vscode.commands.executeCommand('setContext', 'vsCodeSpace.isPaused', false);
			spaceViewProvider.sendCommand('setPaused', false);
		}),
		vscode.commands.registerCommand('vsCodeSpace.reset', () => {
			vscode.commands.executeCommand('setContext', 'vsCodeSpace.isPaused', false);
			spaceViewProvider.sendCommand('reset');
		}),
		vscode.commands.registerCommand('vsCodeSpace.timeScaleUp', () => {
			spaceViewProvider.sendCommand('adjustTimeScale', 1);
		}),
		vscode.commands.registerCommand('vsCodeSpace.timeScaleDown', () => {
			spaceViewProvider.sendCommand('adjustTimeScale', -1);
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetSolarSystem', () => {
			spaceViewProvider.sendCommand('loadPreset', 'solar_system');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetBinary', () => {
			spaceViewProvider.sendCommand('loadPreset', 'binary');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetThreeBody', () => {
			spaceViewProvider.sendCommand('loadPreset', 'three_body');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetGalaxy', () => {
			spaceViewProvider.sendCommand('loadPreset', 'galaxy');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetCollision', () => {
			spaceViewProvider.sendCommand('loadPreset', 'collision');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetRing', () => {
			spaceViewProvider.sendCommand('loadPreset', 'ring');
		}),
		vscode.commands.registerCommand('vsCodeSpace.presetCluster', () => {
			spaceViewProvider.sendCommand('loadPreset', 'cluster');
		}),
		// Spawn body commands
		vscode.commands.registerCommand('vsCodeSpace.spawnMenu', async () => {
			const choice = await vscode.window.showQuickPick([
				{ label: '🪐 Planet', description: 'Small, light body', value: 'planet' },
				{ label: '⭐ Star', description: 'Medium, hot body', value: 'star' },
				{ label: '🔴 Giant', description: 'Large, heavy body', value: 'giant' },
				{ label: '⚫ Black Hole', description: 'Massive, dense body', value: 'blackhole' },
				{ label: '🪨 Asteroid', description: 'Tiny body', value: 'asteroid' }
			], { placeHolder: 'Select body type to spawn' });
			if (choice) {
				spaceViewProvider.sendCommand('spawnBody', choice.value);
			}
		}),
		vscode.commands.registerCommand('vsCodeSpace.spawnPlanet', () => {
			spaceViewProvider.sendCommand('spawnBody', 'planet');
		}),
		vscode.commands.registerCommand('vsCodeSpace.spawnStar', () => {
			spaceViewProvider.sendCommand('spawnBody', 'star');
		}),
		vscode.commands.registerCommand('vsCodeSpace.spawnGiant', () => {
			spaceViewProvider.sendCommand('spawnBody', 'giant');
		}),
		vscode.commands.registerCommand('vsCodeSpace.spawnBlackHole', () => {
			spaceViewProvider.sendCommand('spawnBody', 'blackhole');
		}),
		vscode.commands.registerCommand('vsCodeSpace.spawnAsteroid', () => {
			spaceViewProvider.sendCommand('spawnBody', 'asteroid');
		})
	);
}

// This method is called when your extension is deactivated
export function deactivate() {
	console.log('VS Code Space: Extension deactivated');
}

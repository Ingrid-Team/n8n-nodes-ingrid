import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, Icon, INodeProperties } from 'n8n-workflow';

export class IngridApi implements ICredentialType {
	name = 'ingridApi';
	displayName = 'Ingrid API';
	icon: Icon = { light: 'file:ingrid.svg', dark: 'file:ingrid.dark.svg' };
	documentationUrl = 'https://app.ingrid.team/aide/sync-api';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Created by an Owner or Admin in Ingrid: Sync › Your automations › Create a key. It starts with ingrid_.',
		},
		{
			displayName: 'Ingrid Address',
			name: 'baseUrl',
			type: 'string',
			default: 'https://app.ingrid.team',
			description: 'Change it only if your company uses its own address (Enterprise plan)',
		},
	];
	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};
	test: ICredentialTestRequest = {
		request: { baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}/v1', url: '/moi' },
	};
}

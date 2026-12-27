import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import type { NodeConnectionType } from 'n8n-workflow';

type Ctx = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

/** One call to the Ingrid API (https://app.ingrid.team/v1), with the company key. */
export async function ingridRequest(this: Ctx, method: IHttpRequestMethods, path: string, body?: IDataObject, qs?: IDataObject) {
	const creds = await this.getCredentials('ingridApi');
	const base = String(creds.baseUrl || 'https://app.ingrid.team').replace(/\/+$/, '');
	try {
		return await this.helpers.httpRequestWithAuthentication.call(this, 'ingridApi', {
			method, url: `${base}/v1${path}`, body, qs, json: true,
		});
	} catch (error) {
		// Ingrid answers { erreur: "…" } with a clear message: keep it.
		throw new NodeApiError(this.getNode(), error as never);
	}
}

export class Ingrid implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ingrid',
		name: 'ingrid',
		icon: { light: 'file:ingrid.svg', dark: 'file:ingrid.dark.svg' },
		usableAsTool: true,
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Create tasks, post news and search in Ingrid',
		defaults: { name: 'Ingrid' },
		inputs: ['main' as NodeConnectionType],
		outputs: ['main' as NodeConnectionType],
		credentials: [{ name: 'ingridApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Task', value: 'task' },
					{ name: 'News', value: 'news' },
					{ name: 'Person', value: 'person' },
					{ name: 'Project', value: 'project' },
				],
				default: 'task',
			},
			// ---- Task ----
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['task'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a task', description: 'Create a task for someone in the team (key right: create tasks)' },
					{ name: 'Search', value: 'search', action: 'Search tasks', description: 'Search tasks that belong to a project or a journey (key right: search)' },
				],
				default: 'create',
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['task'], operation: ['create'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additional',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['task'], operation: ['create'] } },
				options: [
					{ displayName: 'Due Date', name: 'due', type: 'string', default: '', placeholder: '2027-01-15', description: 'YYYY-MM-DD' },
					{ displayName: 'For (Email or ID)', name: 'assignee', type: 'string', default: '', placeholder: 'camille@company.com', description: 'Someone in the team. Empty: the person who created the key.' },
					{ displayName: 'Link', name: 'link', type: 'string', default: '', placeholder: 'https://…' },
					{ displayName: 'Notes', name: 'notes', type: 'string', typeOptions: { rows: 3 }, default: '' },
					{ displayName: 'Priority', name: 'priority', type: 'options', options: [{ name: 'Normal', value: 'normale' }, { name: 'High', value: 'haute' }, { name: 'Urgent', value: 'urgente' }], default: 'normale' },
					{ displayName: 'Project Name or ID', name: 'project', type: 'options', typeOptions: { loadOptionsMethod: 'getProjects' }, default: '', description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>' },
				],
			},
			// ---- News ----
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['news'] } },
				options: [{ name: 'Post', value: 'post', action: 'Post news in flow', description: 'Post news for the whole company, marked “by an automation” (key right: post in Flow)' }],
				default: 'post',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 3 },
				required: true,
				default: '',
				displayOptions: { show: { resource: ['news'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'newsAdditional',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['news'] } },
				options: [{ displayName: 'Link', name: 'link', type: 'string', default: '', placeholder: 'https://…' }],
			},
			// ---- Person, Project ----
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['person', 'project'] } },
				options: [{ name: 'Search', value: 'search', action: 'Search', description: 'Search by name (key right: search)' }],
				default: 'search',
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: { show: { operation: ['search'] } },
				options: [{ displayName: 'Search Text', name: 'query', type: 'string', default: '', description: 'Empty: the first ones' }],
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { operation: ['search'] } },
			},
		],
	};

	methods = {
		loadOptions: {
			async getProjects(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const list = (await ingridRequest.call(this, 'GET', '/chercher', undefined, { type: 'projet', limite: 50 })) as IDataObject[];
				return [{ name: '—', value: '' }, ...list.map(p => ({ name: String(p.nom), value: String(p.id) }))];
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				if (resource === 'task' && operation === 'create') {
					const a = this.getNodeParameter('additional', i, {}) as IDataObject;
					const body: IDataObject = { titre: this.getNodeParameter('title', i), pour: a.assignee || undefined,
						echeance: a.due || undefined, projet: a.project || undefined, priorite: a.priority || undefined, notes: a.notes || undefined, lien: a.link || undefined };
					out.push({ json: (await ingridRequest.call(this, 'POST', '/taches', body)) as IDataObject, pairedItem: { item: i } });
				} else if (resource === 'news') {
					const body: IDataObject = { texte: this.getNodeParameter('text', i), lien: (this.getNodeParameter('newsAdditional', i, {}) as IDataObject).link || undefined };
					out.push({ json: (await ingridRequest.call(this, 'POST', '/flow', body)) as IDataObject, pairedItem: { item: i } });
				} else {
					const type = resource === 'task' ? 'tache' : resource === 'person' ? 'personne' : 'projet';
					const list = (await ingridRequest.call(this, 'GET', '/chercher', undefined,
						{ type, q: (this.getNodeParameter('filters', i, {}) as IDataObject).query || '', limite: this.getNodeParameter('limit', i, 50) })) as IDataObject[];
					for (const r of list) out.push({ json: r, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) { out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } }); continue; }
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}

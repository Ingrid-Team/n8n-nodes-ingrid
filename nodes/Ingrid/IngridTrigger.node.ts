import { createHmac, timingSafeEqual } from 'crypto';
import type { IDataObject, IHookFunctions, INodeType, INodeTypeDescription, IWebhookFunctions, IWebhookResponseData } from 'n8n-workflow';
import type { NodeConnectionType } from 'n8n-workflow';
import { ingridRequest } from './Ingrid.node';

/**
 * Ingrid Trigger: n8n subscribes by itself when the workflow is activated (POST /v1/abonnements) and unsubscribes when it is
 * deactivated (DELETE /v1/abonnements/:id). Each delivery is signed: X-Ingrid-Signature = sha256=HMAC(body, signature).
 */
export class IngridTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ingrid Trigger',
		name: 'ingridTrigger',
		icon: { light: 'file:ingrid.svg', dark: 'file:ingrid.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when something happens in Ingrid',
		defaults: { name: 'Ingrid Trigger' },
		inputs: [],
		outputs: ['main' as NodeConnectionType],
		credentials: [{ name: 'ingridApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				required: true,
				default: 'tache.creee',
				description: 'Tasks are sent only when they belong to a project or a journey. Never the text of a message.',
				options: [
					{ name: 'A Departure Is Started', value: 'depart.lance' },
					{ name: 'A Goal Is Reached', value: 'objectif.atteint' },
					{ name: 'A Message Is Posted for the Whole Company', value: 'flow.publie' },
					{ name: 'A Pulse Is Closed', value: 'pulse.clos' },
					{ name: 'A Task Is Created', value: 'tache.creee' },
					{ name: 'A Task Is Done', value: 'tache.faite' },
					{ name: 'A Task Is Late', value: 'tache.retard' },
					{ name: 'An Arrival Is Started', value: 'arrivee.lancee' },
					{ name: 'An Event Is Created for the Whole Company', value: 'evenement.cree' },
					{ name: 'Someone Is Invited', value: 'personne.invitee' },
					{ name: 'Someone Is Removed From the Team', value: 'personne.retiree' },
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				return !!data.subscriptionId && data.event === this.getNodeParameter('event');
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				const event = this.getNodeParameter('event') as string;
				const r = (await ingridRequest.call(this, 'POST', '/abonnements', { url: this.getNodeWebhookUrl('default'), evenement: event })) as IDataObject;
				data.subscriptionId = r.id; data.signature = r.signature; data.event = event;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.subscriptionId) {
					try {
						await ingridRequest.call(this, 'DELETE', `/abonnements/${data.subscriptionId}`);
					} catch (error) {
						// The subscription may already be gone (key removed in Ingrid): say so in the logs and go on.
						this.logger.warn(`Ingrid: could not remove subscription ${String(data.subscriptionId)}: ${(error as Error).message}`);
					}
				}
				delete data.subscriptionId; delete data.signature; delete data.event;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const data = this.getWorkflowStaticData('node');
		const secret = String(data.signature ?? '');
		const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
		const got = String(this.getHeaderData()['x-ingrid-signature'] ?? '');
		if (secret && raw && got) {
			const want = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
			const a = Buffer.from(want), b = Buffer.from(got);
			if (a.length !== b.length || !timingSafeEqual(a, b)) return { webhookResponse: 'signature', workflowData: [] };
		}
		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData() as IDataObject)] };
	}
}

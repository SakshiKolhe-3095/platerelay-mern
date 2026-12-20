import { api } from './client';

const data = (r) => r.data.data;

export const browseListings = (params) => api.get('/listings', { params }).then(data);
export const fetchMine = (params) => api.get('/listings/mine', { params }).then(data);
export const fetchListing = (id) => api.get(`/listings/${id}`).then((r) => r.data.data.listing);
export const createListing = (body) => api.post('/listings', body).then((r) => r.data.data.listing);
export const updateListing = (id, body) => api.patch(`/listings/${id}`, body).then((r) => r.data.data.listing);
export const cancelListing = (id) => api.post(`/listings/${id}/cancel`).then((r) => r.data.data.listing);
export const claimListing = (id) => api.post(`/listings/${id}/claim`).then((r) => r.data.data.listing);
export const releaseListing = (id) => api.post(`/listings/${id}/release`).then((r) => r.data.data.listing);
export const fetchPickupCode = (id) => api.get(`/listings/${id}/pickup-code`).then(data);
export const verifyPickup = (id, code) => api.post(`/listings/${id}/verify`, { code }).then((r) => r.data.data.listing);
export const fetchEvents = (id) => api.get(`/listings/${id}/events`).then((r) => r.data.data.events);
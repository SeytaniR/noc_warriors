/**
 * @file CableChainComponent.js
 * @description Pure ECS data factory for Cledenir's twin badisco telephone
 * cables, swing arcs, and active Alligator Grapple tether coordinates.
 */

/**
 * Create a CableChain component.
 * @returns {object} Plain CableChain component object.
 */
export function createCableChain() {
  return {
    primaryColor: '#ffd400',
    secondaryColor: '#e61e2a',
    wireColor: '#151926',
    swingTimer: 0,
    swingReach: 90,
    swingAngle: 0,
    grappleActive: false,
    grappleTimer: 0,
    grappleTargetX: 0,
    grappleTargetY: 0,
    grappleHookedEntityId: null
  };
}

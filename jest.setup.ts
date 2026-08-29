import '@testing-library/jest-dom';

// MobX's strict mode surfaces state mutated outside an action as a warning
// rather than a failure. In tests that should be loud: a store that mutates
// outside an action is a store whose updates can be missed by observers.
import { configure } from 'mobx';

configure({ enforceActions: 'observed', computedRequiresReaction: false });

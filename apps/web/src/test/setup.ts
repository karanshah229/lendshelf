import '@testing-library/jest-dom/vitest';

import { setPlatform } from '@lendshelf/core/platform';
import { fakePlatform } from '@lendshelf/core/platform/testing';

setPlatform({ ...fakePlatform(), os: 'web' });

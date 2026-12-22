/** Installs a test platform (in-memory storage, no-op side effects) before every test file. */
import { setPlatform } from '@lendshelf/core/platform';
import { fakePlatform } from '@lendshelf/core/platform/testing';

setPlatform(fakePlatform());

/** Installs a test platform (in-memory storage, no-op side effects) before every test file. */
import { setPlatform } from '@/platform';
import { fakePlatform } from '@/platform/testing';

setPlatform(fakePlatform());

export default {
  platforms: {
    'linux.debian': {
      aspects: ['vm'] as const,
    },
  },
  variables: {
    vm: true,
  },
};

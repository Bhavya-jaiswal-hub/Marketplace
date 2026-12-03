const React = require('react');
const { createRoot } = require('test-renderer');

function collectFiberNodes(fiber, results = []) {
  if (!fiber) return results;
  // Skip root fiber (tag 3 = HostRoot) and fragment/memo wrappers without props if needed,
  // but include HostComponent (5), FunctionComponent (0), ClassComponent (1), ForwardRef (11), Memo (14/15)
  const isElementFiber =
    fiber.tag === 0 ||
    fiber.tag === 1 ||
    fiber.tag === 5 ||
    fiber.tag === 11 ||
    fiber.tag === 14 ||
    fiber.tag === 15;

  if (isElementFiber && fiber.type) {
    results.push(fiber);
  }
  if (fiber.child) {
    collectFiberNodes(fiber.child, results);
  }
  if (fiber.sibling) {
    collectFiberNodes(fiber.sibling, results);
  }
  return results;
}

function getDirectChildFibers(fiber) {
  const children = [];
  let curr = fiber ? fiber.child : null;
  while (curr) {
    if (curr.tag === 6) {
      // HostText
      if (curr.memoizedProps != null) {
        children.push(String(curr.memoizedProps));
      }
    } else if (curr.type) {
      children.push(wrapFiber(curr));
    } else if (curr.child) {
      children.push(...getDirectChildFibers(curr));
    }
    curr = curr.sibling;
  }
  return children;
}

function getCurrentFiber(fiber) {
  if (!fiber || !fiber.alternate) return fiber;
  let root = fiber;
  while (root.return) root = root.return;
  if (root.stateNode && root.stateNode.current && root.stateNode.current !== root) {
    return fiber.alternate;
  }
  return fiber;
}

function wrapFiber(fiber) {
  if (!fiber || typeof fiber === 'string') return fiber;

  const matchesProps = (inst, expectedProps) => {
    if (!inst || !inst.props) return false;
    return Object.keys(expectedProps).every((key) => inst.props[key] === expectedProps[key]);
  };

  const findAll = (predicate, options) => {
    const active = getCurrentFiber(fiber);
    const matchDeepestOnly = options && options.deep === false;
    const allFibers = collectFiberNodes(active.child, []);
    const wrapped = allFibers.map(wrapFiber);
    const matched = wrapped.filter((inst) => predicate(inst));
    if (matchDeepestOnly) {
      return matched;
    }
    return matched;
  };

  const find = (predicate) => {
    const all = findAll(predicate);
    if (all.length === 0) {
      throw new Error('No instances found matching predicate');
    }
    if (all.length > 1) {
      // If multiple fibers share the same props (e.g. a composite wrapper + its inner View),
      // prefer the outermost composite fiber (the first one in DFS order) if they are in the same subtree,
      // matching react-test-renderer's findByProps behavior when only 1 logical component has that testID.
      const first = all[0];
      const allInSameSubtree = all.every((other) => {
        if (other === first) return true;
        const descendants = collectFiberNodes(getCurrentFiber(first._fiber).child, []);
        return descendants.includes(other._fiber) || descendants.includes(other._fiber.alternate);
      });
      if (allInSameSubtree) {
        return first;
      }
      throw new Error(`Expected 1 but found ${all.length} instances`);
    }
    return all[0];
  };

  const findAllByType = (type) => findAll((inst) => inst.type === type);
  const findByType = (type) => find((inst) => inst.type === type);
  const findAllByProps = (props) => findAll((inst) => matchesProps(inst, props));
  const findByProps = (props) => find((inst) => matchesProps(inst, props));

  return {
    _fiber: fiber,
    get type() {
      return getCurrentFiber(fiber).type;
    },
    get props() {
      return getCurrentFiber(fiber).memoizedProps || {};
    },
    get children() {
      return getDirectChildFibers(getCurrentFiber(fiber));
    },
    findAll,
    find,
    findAllByType,
    findByType,
    findAllByProps,
    findByProps,
  };
}

function create(element) {
  const root = createRoot();
  root.render(element);

  const getFirstChildOrNull = () => {
    const json = root.container.toJSON();
    if (!json || !json.children || json.children.length === 0) return null;
    if (json.children.length === 1 && typeof json.children[0] !== 'string') {
      return json.children[0];
    }
    return json;
  };

  return {
    get root() {
      const findAnyFiber = (container) => {
        if (container.unstable_fiber) return container.unstable_fiber;
        for (const ch of container.children || []) {
          if (typeof ch !== 'string' && ch.unstable_fiber) {
            let f = ch.unstable_fiber;
            while (f.return) f = f.return;
            return f;
          }
        }
        return null;
      };
      const hostRootFiber = findAnyFiber(root.container);
      const firstChild = hostRootFiber ? hostRootFiber.child : null;
      return wrapFiber(firstChild || hostRootFiber);
    },
    toJSON() {
      return getFirstChildOrNull();
    },
    update(nextElement) {
      root.render(nextElement);
    },
    unmount() {
      root.unmount();
    },
    toTree() {
      return getFirstChildOrNull();
    },
  };
}

const act = React.act;

module.exports = {
  __esModule: true,
  default: { create, act },
  create,
  act,
};

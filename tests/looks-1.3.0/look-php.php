<?php
// Stand-ins for the Joomla classes the plugin extends or calls, just enough to load it.
namespace Joomla\CMS\Plugin { abstract class CMSPlugin { public $params; public function __construct(...$a) {} } }
namespace Joomla\Event { interface SubscriberInterface { public static function getSubscribedEvents(): array; } interface EventInterface {} class Event {} }
namespace Joomla\CMS\Uri { class Uri { public static function root($p = false) { return $p ? '' : 'http://x/'; } public static function getInstance() { return new self; } } }
namespace {
define('_JEXEC', 1);
require $argv[1];
use ChaoticFishDesign\Plugin\System\ReelFishy\Extension\ReelFishy;
$fails = 0;
$ok = function ($c, $m) use (&$fails) { echo ($c ? 'PASS ' : 'FAIL ') . $m . "\n"; if (!$c) $fails++; };
// 1. the look() mapping
$cases = ['' => 'clean-chaos', 'clean-chaos' => 'clean-chaos', 'chaos' => 'clean-chaos', 'chaotic' => 'clean-chaos', 'Chaotic' => 'clean-chaos',
  'CHAOS' => 'clean-chaos', 'nonsense' => 'clean-chaos', '<script>' => 'clean-chaos', 'appropriate-chaos' => 'appropriate-chaos',
  'Appropriate Chaos' => 'appropriate-chaos', 'appropriate' => 'appropriate-chaos', ' appropriate_chaos ' => 'appropriate-chaos', 'appropriate-chaos-x' => 'clean-chaos'];
foreach ($cases as $in => $want) $ok(ReelFishy::look($in) === $want, "look('$in') = " . ReelFishy::look($in));
// 2. the tag attribute reader keeps look and writes the canonical id
$r = new ReflectionClass(ReelFishy::class);
$p = $r->newInstanceWithoutConstructor();
$m = $r->getMethod('attributes'); $m->setAccessible(true);
foreach (['look="chaotic"' => 'clean-chaos', 'look="chaos"' => 'clean-chaos', 'look="appropriate-chaos"' => 'appropriate-chaos', 'look="weird"' => 'clean-chaos'] as $tag => $want) {
  $a = $m->invoke($p, 'src="https://example.org/a.mp4" ' . $tag);
  $ok(($a['look'] ?? null) === $want, "tag $tag -> look=\"" . ($a['look'] ?? '(missing)') . '"');
}
$a = $m->invoke($p, 'src="https://example.org/a.mp4"');
$ok(!isset($a['look']), 'a tag without look gets no look attribute (site default applies)');
exit($fails ? 1 : 0);
}

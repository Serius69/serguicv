<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CommercialContactTest extends TestCase
{
    public function test_public_routes_render_contact_slots_without_serialized_numbers(): void
    {
        Http::fake(['*' => Http::response([], 200)]);

        foreach (['/', '/en', '/v2'] as $route) {
            $response = $this->get($route)->assertOk();
            $html = $response->getContent();

            $this->assertStringContainsString('data-work-contact', $html);
            $this->assertStringContainsString('js/commercial-contact.js', $html);
            $this->assertStringNotContainsString('789'.'39071', $html);
            $this->assertStringNotContainsString('640'.'12326', $html);
            $this->assertStringNotContainsString('mailto:', $html);
        }
    }
}

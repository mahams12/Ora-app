import 'package:flutter/material.dart';

import '../../../shared/widgets/marketplace_empty_state.dart';
import '../../../../super_app/presentation/widgets/ora_module_bottom_bar.dart';

class ServicesEmptyView extends StatelessWidget {
  const ServicesEmptyView({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(title: const Text('Saved')),
      bottomNavigationBar: const OraModuleBottomBar(
        selected: OraModuleDestination.services,
      ),
      body: const MarketplaceEmptyState(
        title: 'No saved services yet',
        message:
            'Verified services can be saved once providers are onboarded.',
        icon: Icons.bookmark_border_rounded,
      ),
    );
  }
}
